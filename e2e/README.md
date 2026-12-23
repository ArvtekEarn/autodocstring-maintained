# End-to-end tests

- `run.js` + `suite.js`: desktop VS Code via @vscode/test-electron (CI runs it under xvfb): `npm run e2e`.
- `web.py`: the same flows through the VS Code *web server* build + Playwright, for machines without GTK:
  1. download `https://update.code.visualstudio.com/latest/server-linux-x64-web/stable`, untar
  2. `code-server --extensions-dir ext --server-data-dir data --install-extension autodocstring-maintained.vsix`
  3. `code-server --host 127.0.0.1 --port 8123 --without-connection-token --accept-server-license-terms --extensions-dir ext --server-data-dir data`
  4. in `$WS`: `a.py` (class with `__init__`), `b.py` (def with a `query = """..."""` body), `c.py` (docstring
     with a removed parameter), `d.py` (shebang + import), plus `.vscode/settings.json` with
     `"autoDocstring.docstringFormat": "google"`; then `WS=... python3 e2e/web.py`
- Result 8 Dec 2026 (VS Code web server, latest stable, extension 1.0.0 .vsix): all 4 pass — class docstring
  with `__init__` args, docstring generated above a SQL string (#311), unindented module docstring (#152),
  Update Docstring kept "Add things." and "The first value.", added `b`, dropped `old`, added Returns.
- Result 12 Dec 2026 (VS Code web server latest stable, extension 1.1.0 .vsix): the same 4 pass; plus `e.py`
  (`def stats(values) -> Tuple[int, float]` returning `n, mean`) with `"docstringFormat": "numpy"` and
  `"blankLineAfterLastSection": true`: Returns lists `n : int` and `mean : float`, blank line before the closing quotes.
- Result 13 Dec 2026 (VS Code web server 1.150 stable, extension 1.2.0 .vsix, `"updateDocstringsOnSave": true` in the
  workspace settings): the 4 above pass (a.py now with `*args`/`**kw`, listed in signature order, untyped); `f.py`
  (module strings before and after the def, `"""` typed at column 0, `*roles: str`, `ValueError` raised twice):
  docstring generated (#253), `*roles (str)` (#171), one ValueError (#250); `s.py` edited and saved: `b` and Returns
  added, "The a." kept, the summary-only `g` untouched (#179); `n.ipynb`: right-click in the code cell shows
  Generate/Update Docstring and Generate writes the Google docstring in the cell (#180).
- `web_pro.py` (1.2.3, same server setup, `b.py` only): no pop-up after a generated docstring, and the palette command
  "Document a Whole Project (Pro, planned)" opens `/pro/?from=ext` (request blocked, so nothing is counted).
- Result 23 Dec 2026 (VS Code web server latest stable, extension 1.2.3 .vsix): all 7 files of `web.py` as on 13 Dec, `web_pro.py`
  3 of 3. With 2 GB of memory run one server and one browser at a time, with `"chat.disableAIFeatures": true`.
