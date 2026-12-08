// Copies the docstring templates next to the bundle (dist/templates), where get_template.ts reads them.
const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "..", "src", "docstring", "templates");
const dst = path.join(__dirname, "..", "dist", "templates");
fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(dst, f));
