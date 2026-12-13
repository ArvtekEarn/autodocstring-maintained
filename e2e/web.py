"""End-to-end in a real VS Code (web server build + Chromium via Playwright), for machines without GTK.
Setup: see e2e/README.md. Usage: WS=/path/to/workspace python3 e2e/web.py
Types \"\"\" + Enter under a class, under a def whose body holds a SQL string (#311) and at the top of a
module; runs "Update Docstring" on a function whose signature changed; prints each file."""
import os
import pathlib
import sys
import time

from playwright.sync_api import sync_playwright

WS = os.environ.get("WS", "/tmp/vsserver/ws")
PORT = os.environ.get("PORT", "8123")
TYPE_CASES = [("a.py", 2), ("b.py", 2), ("d.py", 2), ("f.py", 6)]  # file, 1-based line where \"\"\" is typed
UPDATE_CASES = [("c.py", 1)]
SAVE_CASES = [("s.py", 7)]  # 1.2 (#179): edit this line and save with autoDocstring.updateDocstringsOnSave on
NOTEBOOK_CASES = ["n.ipynb"]  # 1.2 (#180): Generate Docstring on line 2 of the first code cell


def open_at(pg, name, line):
    pg.keyboard.press("Control+p"); time.sleep(1)
    pg.keyboard.type(name); time.sleep(1); pg.keyboard.press("Enter"); time.sleep(3)
    pg.click(".monaco-editor .view-lines"); time.sleep(0.5)
    pg.keyboard.press("Control+g"); time.sleep(0.5)
    pg.keyboard.type(str(line)); pg.keyboard.press("Enter"); time.sleep(0.5)
    pg.keyboard.press("End"); time.sleep(0.3)


with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
    pg = b.new_page(viewport={"width": 1400, "height": 900})
    pg.goto(f"http://127.0.0.1:{PORT}/?folder={WS}")
    pg.wait_for_selector(".monaco-workbench", timeout=60000)
    time.sleep(15)
    for name, line in TYPE_CASES:
        open_at(pg, name, line)
        pg.keyboard.type('"""'); time.sleep(1.5)
        pg.keyboard.press("Enter"); time.sleep(2)
        pg.keyboard.press("Escape"); time.sleep(0.3)
        pg.keyboard.press("Control+s"); time.sleep(1.5)
        print("=====", name); print(pathlib.Path(WS, name).read_text())
    for name, line in UPDATE_CASES:
        open_at(pg, name, line)
        pg.keyboard.press("F1"); time.sleep(1)
        pg.keyboard.type("autoDocstring: Update Docstring"); time.sleep(1.5)
        pg.keyboard.press("Enter"); time.sleep(2)
        pg.keyboard.press("Control+s"); time.sleep(1.5)
        print("=====", name, "(Update Docstring)"); print(pathlib.Path(WS, name).read_text())
    for name, line in SAVE_CASES:
        open_at(pg, name, line)
        pg.keyboard.type(" + 0"); time.sleep(0.5)
        pg.keyboard.press("Control+s"); time.sleep(2)
        print("=====", name, "(saved with updateDocstringsOnSave)"); print(pathlib.Path(WS, name).read_text())
    for name in NOTEBOOK_CASES:
        pg.keyboard.press("Control+p"); time.sleep(1)
        pg.keyboard.type(name); time.sleep(1); pg.keyboard.press("Enter"); time.sleep(5)
        line2 = pg.locator(".notebook-editor .cell-editor-container .view-line").nth(1)
        line2.click(button="right"); time.sleep(1.5)  # the editor context menu of a cell (#180)
        pg.locator(".context-view .action-label", has_text="Generate Docstring").first.click(); time.sleep(2)
        pg.keyboard.press("Escape"); time.sleep(0.3)
        pg.keyboard.press("Control+s"); time.sleep(2)
        import json
        cell = json.loads(pathlib.Path(WS, name).read_text())["cells"][0]["source"]
        print("=====", name, "(notebook cell)"); print("".join(cell))
    pg.screenshot(path=os.path.join(os.path.dirname(WS), "shot.png"))
    b.close()
