// The "planned Pro" command: honest title, marked link, no pop-up and no network code in the extension.
import chai = require("chai");
import "mocha";
import * as fs from "fs";
import * as path from "path";
import { proInterestCommand, proInterestUrl } from "../constants";

const expect = chai.expect;
const root = path.join(__dirname, "..", "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

function sources(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
            return e.name === "test" ? [] : sources(p);
        }
        return p.endsWith(".ts") ? [p] : [];
    });
}

describe("planned Pro command", () => {
    it("says in the palette that the feature is planned", () => {
        const command = manifest.contributes.commands.find((c: { command: string }) => c.command === proInterestCommand);
        expect(command.title).to.contain("planned");
        expect(command.category).to.equal("autoDocstring");
    });

    it("is offered in Python files only, and in no menu or keybinding", () => {
        const { commandPalette, ...menus } = manifest.contributes.menus;
        const entry = commandPalette.find((c: { command: string }) => c.command === proInterestCommand);
        expect(entry.when).to.contain("python");
        expect(JSON.stringify([menus, manifest.contributes.keybindings])).to.not.contain(proInterestCommand);
    });

    it("opens the page with the marker the page counts", () => {
        const url = new URL(proInterestUrl);
        expect(url.origin + url.pathname).to.equal("https://arvtekearn.github.io/autodocstring-maintained/pro/");
        expect(url.searchParams.get("from")).to.equal("ext");
    });

    it("opens the page only from the command, and the extension has no network code", () => {
        const code = sources(path.join(root, "src")).map((p) => fs.readFileSync(p, "utf8")).join("\n");
        expect(code.split("openExternal(").length - 1).to.equal(1);
        expect(code).to.not.match(/\bfetch\(|XMLHttpRequest|WebSocket|(?:from|require\()\s*["'](?:node:)?(?:https?|net|tls|dgram|axios)["']/);
    });
});
