"""Run against a production server with Python Playwright and Chromium."""
import os
import sys
from playwright.sync_api import expect, sync_playwright


def check(browser, width, url):
    page = browser.new_page(viewport={"width": width, "height": 850})
    page.set_default_timeout(8000)
    if width == 390:
        page.add_init_script("localStorage.setItem('--bottom', '550')")
    page.goto(url, wait_until="networkidle")
    page.locator(".breakdown").first.click()
    expect(page.locator(".commentary")).to_be_visible()
    page.wait_for_timeout(400)

    def jump(chapter, episode, paragraph, opened=True):
        if page.locator(".mobile").is_visible():
            page.locator(".mobile").click()
        nav = page.locator('nav[aria-label="Table of contents"]:visible')
        row = nav.locator(".chapter-row").nth(chapter - 1)
        title = row.locator("button").first.evaluate("b => b.lastChild.textContent")
        toggle = row.locator(".episode-toggle")
        if toggle.get_attribute("aria-expanded") != "true":
            toggle.click()
        nav.locator(".episode-list button").nth(episode - 1).click()
        target = page.locator(f'[id="{chapter}-{paragraph}"]')
        target.wait_for()
        # Wait for drawer exit and any deferred scroll or resize work.
        page.wait_for_timeout(500)
        top = target.bounding_box()["y"]
        bottom = 850
        if opened and width <= 760:
            expect(page.locator(".commentary")).to_be_visible()
            bottom = page.locator(".commentary").bounding_box()["y"]
        assert page.url.endswith(f"#{chapter}-{paragraph}")
        assert page.locator("header").bounding_box()["height"] <= top < bottom
        if opened:
            expect(target.locator(".breakdown")).to_have_attribute("aria-expanded", "true")
            expect(page.locator(".commentary h3")).to_have_text(f"Paragraph {paragraph}")
            expect(page.locator(".commentary blockquote")).to_have_text(title)
        else:
            expect(page.locator(".commentary")).to_have_count(0)

    jump(1, 4, 11)
    page.locator('[id="1-13"] .breakdown').click()
    jump(1, 4, 11)
    jump(24, 10, 76)
    jump(24, 9, 73)
    jump(1, 2, 3)
    page.get_by_label("Close breakdown").click()
    expect(page.locator(".commentary")).to_have_count(0)
    page.wait_for_timeout(400)
    jump(1, 3, 4, False)
    print(f"Episode navigation passed at {width}px", flush=True)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
        for width in (1440, 390, 960):
            check(browser, width, sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000")
        browser.close()
