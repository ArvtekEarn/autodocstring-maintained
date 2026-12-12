// Editor-independent docstring planning (no `vscode` import), so the whole pipeline is unit-tested.
import { DocstringFactory } from "./docstring/docstring_factory";
import { parse } from "./parse";
import { DefinitionKind } from "./docstring_parts";
import { headerContaining, isBlank, splitLines, findHeaderAbove, bodyIndentation } from "./parse/definition";

export interface Options {
    template: string;
    quoteStyle: string;
    startOnNewLine: boolean;
    includeExtendedSummary: boolean;
    includeName: boolean;
    guessTypes: boolean;
    omitHintedTypes: boolean;
    /** #284: blank line before the closing quotes when the docstring has sections (pydocstyle D413). */
    blankLineAfterLastSection?: boolean;
    /** One level of indentation in this editor (spaces or a tab). */
    defaultIndentation: string;
}

/** Replace [startLine,startChar]-[endLine,endChar] with `text` (a snippet or plain text). */
export interface Edit {
    startLine: number;
    startChar: number;
    endLine: number;
    endChar: number;
    text: string;
}

export type Plan = { ok: true; kind: DefinitionKind; edit: Edit } | { ok: false; reason: string };

export const NOT_UNDER_DEFINITION =
    "autoDocstring: put the cursor on the line right below a def or class (or at the top of the file for a module docstring).";

export function makeFactory(opts: Options): DocstringFactory {
    return new DocstringFactory(
        opts.template,
        opts.quoteStyle,
        opts.startOnNewLine,
        opts.includeExtendedSummary,
        opts.includeName,
        opts.guessTypes,
        opts.omitHintedTypes,
        opts.blankLineAfterLastSection === true,
    );
}

/**
 * Plans the insertion of a new docstring for the cursor at `cursorLine`.
 * The cursor may be on the (blank) line under a def/class, on the def/class line itself,
 * or at the top of a module.
 */
export function planDocstring(document: string, cursorLine: number, opts: Options): Plan {
    const lines = splitLines(document);
    const containing = headerContaining(lines, cursorLine);
    const target = containing != undefined ? containing.end + 1 : cursorLine;

    // Parse a virtual document with an empty line where the docstring goes.
    const virtual = [...lines.slice(0, target), "", ...lines.slice(target)];
    const virtualText = virtual.join("\n");
    const parts = parse(virtualText, target);
    if (parts.kind === "none") {
        return { ok: false, reason: NOT_UNDER_DEFINITION };
    }

    let indentation = "";
    const header = findHeaderAbove(virtual, target);
    if (header != undefined) {
        indentation = bodyIndentation(virtual, header, target, opts.defaultIndentation);
    }
    const docstring = makeFactory(opts).generateDocstring(parts, indentation);

    let edit: Edit;
    if (target < lines.length && isBlank(lines[target])) {
        edit = { startLine: target, startChar: 0, endLine: target, endChar: lines[target].length, text: docstring };
    } else if (target < lines.length) {
        edit = { startLine: target, startChar: 0, endLine: target, endChar: 0, text: docstring + "\n" };
    } else {
        const last = lines.length - 1;
        const len = lines[last].length;
        edit = { startLine: last, startChar: len, endLine: last, endChar: len, text: "\n" + docstring };
    }
    return { ok: true, kind: parts.kind, edit };
}

/** Turns a snippet into the text VS Code shows once placeholders are accepted as is. */
export function snippetToText(snippet: string): string {
    let out = "";
    let depth = 0;
    for (let i = 0; i < snippet.length; i++) {
        const c = snippet[i];
        if (c === "\\" && i + 1 < snippet.length && "\\$}".includes(snippet[i + 1])) {
            out += snippet[++i];
        } else if (c === "$" && snippet[i + 1] === "{") {
            i = snippet.indexOf(":", i); // skip "${n:"
            depth++;
        } else if (c === "$" && /\d/.test(snippet[i + 1] || "")) {
            while (/\d/.test(snippet[i + 1] || "")) {
                i++;
            }
        } else if (c === "}" && depth > 0) {
            depth--; // end of a placeholder
        } else {
            out += c;
        }
    }
    return out;
}

/** Applies an edit to a document (used by tests and by the update command). */
export function applyEdit(document: string, edit: Edit): string {
    const lines = document.split("\n");
    const offset = (line: number, ch: number) =>
        lines.slice(0, line).reduce((n, l) => n + l.length + 1, 0) + ch;
    const start = offset(edit.startLine, edit.startChar);
    const end = offset(edit.endLine, edit.endChar);
    return document.slice(0, start) + edit.text + document.slice(end);
}
