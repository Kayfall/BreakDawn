"""Local-only fake Supabase and Chromium smoke test. See README for server setup."""
import base64
import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright, expect


site = "http://localhost:3055"
user = dict(id="bbe176bf-181b-4d3a-ad99-222222222222", email="reader@example.org",
            app_metadata={"provider": "google"}, user_metadata={"full_name": "Robin Reader"})
deleted = []
age = 0
reject_refresh = False
refreshes = []
items = {}


def encode(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")


class MockAuth(BaseHTTPRequestHandler):
    def reply(self, data, status=200):
        self.send_response(status)
        self.send_header("X-Supabase-Api-Version", "2024-01-01")
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def study(self):
        if not self.path.startswith("/rest/v1/reader_items"):
            return False
        assert self.headers["apikey"] == "test-public"
        assert self.headers["Authorization"].startswith("Bearer ey")
        if self.command == "POST":
            rows = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            for row in rows:
                assert row["owner"] == user["id"]
                items[row["key"]] = row["value"]
        else:
            query = parse_qs(urlsplit(self.path).query)
            assert query["owner"] == ["eq." + user["id"]]
            if self.command == "DELETE":
                for key in query["key"][0][4:-1].split(","):
                    items.pop(key, None)
        self.reply([dict(key=k, value=v) for k, v in items.items()])
        return True

    def do_GET(self):
        if self.study():
            return
        if self.path.startswith("/auth/v1/authorize?"):
            query = parse_qs(urlsplit(self.path).query)
            assert query["provider"] == ["google"] and query["code_challenge"]
            assert query["redirect_to"] == [site + "/auth/callback"]
            self.send_response(302)
            self.send_header("Location", site + "/auth/callback?code=mock")
            self.end_headers()
        else:
            assert self.path in ("/auth/v1/user", "/auth/v1/admin/users/" + user["id"])
            self.reply(user)

    def do_POST(self):
        if self.study():
            return
        if self.path.startswith("/auth/v1/logout"):
            return self.reply({})
        assert self.path.startswith("/auth/v1/token")
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if "grant_type=refresh_token" in self.path:
            assert body["refresh_token"] == "fake"
            refreshes.append(True)
            if reject_refresh:
                return self.reply(dict(code="refresh_token_not_found", message="Invalid refresh token"), 400)
        else:
            assert body["code_verifier"]
        now = int(time.time())
        claims = dict(sub=user["id"], exp=now+3600, amr=[dict(method="oauth", timestamp=now-age)])
        token = encode(dict(alg="HS256")) + "." + encode(claims) + ".ZmFrZQ"
        self.reply(dict(user=user, access_token=token, refresh_token="fake", expires_in=3600, token_type="bearer"))

    def do_PUT(self):
        assert self.path == "/auth/v1/user"
        assert self.headers["Authorization"].startswith("Bearer ey")
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        user["user_metadata"].update(body["data"])
        self.reply(user)

    def do_DELETE(self):
        if self.study():
            return
        assert self.path == "/auth/v1/admin/users/" + user["id"]
        assert self.headers["apikey"] == "test-private"
        deleted.append(user["id"])
        self.reply(user)


with ThreadingHTTPServer(("127.0.0.1", 54329), MockAuth) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    page = browser.new_page(viewport={"width": 390, "height": 840})
    page.set_default_timeout(7000)
    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def delete(origin, identity):
        return page.request.post(site + "/auth/delete", headers={"Origin": origin},
                                 data={"confirm": identity}).status

    assert delete("https://example.org", user["id"]) == 403
    assert delete(site, user["id"]) == 401
    page.goto(site + "/#2-4", wait_until="networkidle")
    page.locator('[id="2-8"]').evaluate("e=>e.scrollIntoView()")
    page.wait_for_timeout(600)
    page.goto("about:blank")
    page.goto(site,wait_until="networkidle")
    expect(page.locator('[id="2-8"]')).to_be_in_viewport()
    assert not page.locator(".complete").count()
    click("Account")
    age = 600
    click("Continue with Google")
    expect(page.get_by_text(user["email"])).to_be_visible()
    expect(page.get_by_text("Robin Reader", exact=True)).to_be_visible()
    click("Edit display name")
    page.get_by_label("Display name", exact=True).fill("Robin James")
    click("Save name")
    expect(page.get_by_text("Robin James", exact=True)).to_be_visible()
    assert "#2-" in page.url
    assert any(c["httpOnly"] and c["name"].endswith("auth-token") for c in page.context.cookies())
    def reopen_expired():
        global page
        state = page.context.storage_state()
        page.context.close()
        cookie = next(c for c in state["cookies"] if c["name"].endswith("auth-token"))
        assert cookie["expires"] > time.time()
        session = json.loads(base64.urlsafe_b64decode(cookie["value"].removeprefix("base64-") + "==="))
        session["expires_at"] = int(time.time()) - 60
        cookie["value"] = "base64-" + encode(session)
        page = browser.new_context(storage_state=state).new_page()
        page.set_default_timeout(7000)
        page.goto(site, wait_until="networkidle")
        click("Account")

    reopen_expired()
    expect(page.get_by_text(user["email"])).to_be_visible()
    expect(page.get_by_text("Robin James", exact=True)).to_be_visible()
    assert len(refreshes) == 1
    # A temporary outage must leave the session intact for retry.
    click("Close")
    page.locator("dialog").wait_for(state="hidden")
    page.route("**/auth/status", lambda route: route.fulfill(status=502, json={}), times=1)
    click("Account")
    expect(page.get_by_text("Couldn’t reach", exact=False)).to_be_visible()
    click("Check account status")
    expect(page.get_by_text(user["email"])).to_be_visible()

    reject_refresh = True
    reopen_expired()
    expect(page.get_by_role("button", name="Continue with Google")).to_be_visible()
    assert not page.locator(".complete").count()
    assert len(refreshes) == 2
    assert not any(c["name"].endswith("auth-token") for c in page.context.cookies())
    reject_refresh = False
    click("Continue with Google")
    expect(page.get_by_text(user["email"])).to_be_visible()
    expect(page.locator("dialog .sync")).to_have_text("Synced")
    click("Close")
    page.locator("dialog").wait_for(state="hidden")
    page.goto(site + "/#2-4",wait_until="networkidle")
    click("Bookmark paragraph 4")
    assert page.locator(".episode-heading .complete").count() == 0
    finish = page.locator('[id="2-4"] + .episode-end .complete')
    expect(finish).to_have_text("Mark episode 2.1 complete")
    finish.click()
    expect(finish).to_have_attribute("aria-pressed", "true")
    finish.click()
    expect(finish).to_have_attribute("aria-pressed", "false")
    finish.click()
    page.locator('[id="2-4"]').evaluate("el => el.scrollIntoView()")
    page.locator('[id="2-4"] p').evaluate("""p=>{
        const r=document.createRange();
        r.selectNodeContents(p);r.setEnd(p.firstChild,3);
        const s=getSelection();s.removeAllRanges();s.addRange(r)
    }""")
    popup = page.get_by_role("group", name="Selection tools")
    expect(popup).to_be_visible()
    box = popup.bounding_box()
    assert 0 <= box["x"] and box["x"] + box["width"] <= page.viewport_size["width"]
    click("Mint")
    marked = page.locator('[id="2-4"] mark').first
    expect(marked).to_have_attribute("data-color","Mint")
    marked.click()
    click("Note")
    expect(page.locator(".note-editor q")).to_have_count(0)
    page.get_by_role("textbox",name="Private note").fill("Private reflection")
    assert page.evaluate("() => [...CSS.highlights.get('note-selection')][0].toString()") == marked.text_content()
    expect(page.get_by_role("button", name="Save note")).to_have_text("")
    click("Save note")
    assert not page.evaluate("CSS.highlights.has('note-selection')")
    expect(marked).to_have_attribute("data-note","true")
    marked.click()
    click("Edit note")
    expect(page.get_by_role("textbox",name="Private note")).to_have_value("Private reflection")
    click("Close note")
    assert items["note:2-4:0:3"]=="Private reflection" and items["bookmark:2-4"]=="1"
    assert any(k.startswith("episode:2-") for k in items)
    assert items["highlight:2-4:0:3"]=="Mint"
    page.locator('[id="2-8"]').evaluate("e=>e.scrollIntoView()")
    page.wait_for_timeout(600)
    page.goto("about:blank")
    page.wait_for_timeout(600)
    assert items["position"].startswith("2-8:"),items["position"]
    # Fresh browser storage on another device with the same authenticated session.
    other = browser.new_context(storage_state={"cookies":page.context.cookies(),"origins":[]})
    second=other.new_page()
    second.goto(site,wait_until="networkidle")
    expect(second.locator('[id="2-8"]')).to_be_in_viewport()
    expect(second.locator('[id="2-4"] mark').first).to_be_attached()
    expect(second.get_by_label("Bookmark paragraph 4",exact=True)).to_have_attribute("aria-pressed","true")
    second.get_by_role("button",name="Account",exact=True).click()
    expect(second.get_by_text("Robin James",exact=True)).to_be_visible()
    grid = second.locator(".profile-grid")
    expect(grid.locator("button span")).to_have_text(["1/151","1","1","1"])
    grid.locator("button").filter(has_text="Notes").click()
    expect(second.get_by_text("Private reflection",exact=False)).to_be_visible()
    second.get_by_role("button",name="Highlights",exact=True).click()
    expect(second.locator("dialog mark").first).to_have_text(second.locator('[id="2-4"] p').text_content()[:3])
    second.get_by_role("button",name="Progress",exact=True).click()
    second.locator("dialog summary").first.click()
    second.locator("details[open]").get_by_text("Mark chapter complete",exact=True).click()
    expect(second.get_by_text("1 of 26 chapters")).to_be_visible()
    expect(second.locator("dialog .sync")).to_have_text("Synced")
    other.close()
    page.goto(site,wait_until="networkidle")
    click("Account")
    response=page.request.post(site+"/auth/study",headers={"Origin":site},data={"owner":"other","changes":[{"key":"note:2-4","value":"bad"}]})
    assert response.status==409
    assert delete(site, "other") == 409
    assert delete(site, user["id"]) == 403
    assert not deleted
    toggle = page.get_by_label("Sync my reading position")
    toggle.uncheck()
    expect(page.locator("dialog .sync")).to_have_text("Synced")
    assert "position" not in items and items["sync"] == "off"
    assert page.evaluate("id => localStorage.getItem('place:' + id)", user["id"])
    toggle.check()
    expect(page.locator("dialog .sync")).to_have_text("Synced")
    assert "position" in items and "sync" not in items
    click("Sign out")
    expect(page.get_by_text("Signed out on this device.")).to_be_visible()
    assert delete(site, user["id"]) == 401
    age = 0
    click("Continue with Google")
    click("Delete account")
    click("Cancel")
    assert not deleted
    click("Delete account")
    click("Permanently delete account")
    expect(page.get_by_text("Your Break Dawn account was deleted.")).to_be_visible()
    assert deleted == [user["id"]]
    assert delete(site, user["id"]) == 401
    browser.close()
    server.shutdown()
