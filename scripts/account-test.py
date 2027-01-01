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
            app_metadata={"provider": "google"})
deleted = []
age = 0
reject_refresh = False
refreshes = []


def encode(value):
    return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")


class MockAuth(BaseHTTPRequestHandler):
    def reply(self, data, status=200):
        self.send_response(status)
        self.send_header("X-Supabase-Api-Version", "2024-01-01")
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def do_GET(self):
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

    def do_DELETE(self):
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
    click("Account")
    age = 600
    click("Continue with Google")
    expect(page.get_by_text(user["email"])).to_be_visible()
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
    expect(page.get_by_text("Your session ended", exact=False)).to_be_visible()
    assert len(refreshes) == 2
    assert not any(c["name"].endswith("auth-token") for c in page.context.cookies())
    reject_refresh = False
    click("Continue with Google")
    expect(page.get_by_text(user["email"])).to_be_visible()
    assert delete(site, "other") == 409
    assert delete(site, user["id"]) == 403
    assert not deleted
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
