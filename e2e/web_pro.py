"""Planned-Pro command in a real VS Code (web server build + Playwright; server setup: e2e/README.md).
Generates a docstring, checks no pop-up follows, runs the palette command and checks the URL VS Code offers to open.
The request to the page is blocked, so its counters are not touched. Usage: PORT=8124 WS=/path python3 e2e/web_pro.py"""
import os
import sys

from playwright.sync_api import sync_playwright

WS, PORT = os.environ["WS"], os.environ.get("PORT", "8124")
URL = "arvtekearn.github.io/autodocstring-maintained/pro/?from=ext"
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
    ctx = b.new_context(viewport={"width": 1400, "height": 900})
    opened = []
    ctx.route("https://arvtekearn.github.io/**", lambda r: (opened.append(r.request.url), r.abort()))
    pg = ctx.new_page()
    pg.goto(f"http://127.0.0.1:{PORT}/?folder={WS}")
    pg.wait_for_selector(".monaco-workbench", timeout=60000)
    pg.wait_for_timeout(6000)
    pg.keyboard.press("Control+p")
    pg.wait_for_timeout(800)
    pg.keyboard.type("b.py")
    pg.wait_for_timeout(1000)
    pg.keyboard.press("Enter")
    pg.click(".monaco-editor .view-lines")
    pg.wait_for_timeout(5000)  # python activation
    pg.keyboard.press("Control+g")
    pg.wait_for_timeout(500)
    pg.keyboard.type("2")  # right under the def
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(500)
    pg.keyboard.press("F1")
    pg.wait_for_timeout(800)
    pg.keyboard.type("autoDocstring: Generate Docstring")
    pg.wait_for_timeout(1000)
    pg.keyboard.press("Enter")
    pg.wait_for_selector(".view-line:has-text('_summary_')", timeout=20000)
    pg.wait_for_timeout(1500)
    notes = [t for t in pg.locator(".notification-list-item-message").all_inner_texts() if "Pro" in t or "€" in t]
    pg.keyboard.press("Escape")
    pg.keyboard.press("F1")
    pg.wait_for_timeout(800)
    pg.keyboard.type("Document a Whole Project")
    pg.wait_for_timeout(1000)
    label = pg.locator(".quick-input-list .monaco-list-row").first.inner_text().replace("\n", " ")
    pg.keyboard.press("Enter")
    pg.wait_for_selector(".monaco-dialog-box", timeout=20000)
    dialog = pg.locator(".monaco-dialog-box").inner_text()
    if os.environ.get("SHOT"):
        pg.screenshot(path=os.environ["SHOT"])
    pg.locator(".monaco-dialog-box .monaco-button", has_text="Open").first.click()
    pg.wait_for_timeout(2500)
    b.close()
checks = {"no pop-up after a docstring": not notes, "palette title says planned": "Pro, planned" in label, "opens the marked page": [u.split("://")[1] for u in opened] == [URL]}
for name, ok in checks.items():
    print("PASS" if ok else "FAIL", name)
print("label:", label, "\ndialog:", dialog, "\nopened:", opened)
sys.exit(0 if all(checks.values()) else 1)
