// "Update Docstring" (maintained fork, #28, #255, #177): regenerate the docstring of a def/class for
// its current signature while keeping what the user wrote: summary, descriptions of parameters that
// still exist, Returns/Raises text and extra sections (Examples, Notes...). Format-agnostic: works on
// Google, NumPy, Sphinx, Doxygen, DocBlockr and PEP 257 layouts by matching section headers,
// directives (:param x:) and entry names.
import { Edit, Options, makeFactory, planDocstring, snippetToText } from "./core";
import { parse } from "./parse";
import {
    HeaderRange,
    bodyIndentation,
    findHeaderAbove,
    headerContaining,
    indentOf,
    isBlank,
    isCommentLine,
    splitLines,
} from "./parse/definition";

export interface ExistingDocstring {
    start: number;
    end: number;
    opener: string; // e.g. r"""
    closer: string;
    indent: string;
    inner: string[]; // dedented lines between the quotes
}

export type UpdatePlan = { ok: true; edit: Edit; created: boolean } | { ok: false; reason: string };

/** The def/class the cursor belongs to: on its header, its docstring, or inside its body. */
export function headerForCursor(lines: string[], cursorLine: number): HeaderRange | undefined {
    for (let k = cursorLine; k >= 0 && k >= cursorLine - 400; k--) {
        const h = headerContaining(lines, k);
        if (h != undefined) {
            return h;
        }
    }
    return undefined;
}

export function findExistingDocstring(lines: string[], header: HeaderRange): ExistingDocstring | undefined {
    let i = header.end + 1;
    while (i < lines.length && (isBlank(lines[i]) || isCommentLine(lines[i]))) {
        i++;
    }
    if (i >= lines.length) {
        return undefined;
    }
    const m = /^([ \t]*)([rRuU]?)("""|''')/.exec(lines[i]);
    if (m == undefined) {
        return undefined;
    }
    const indent = m[1];
    const quote = m[3];
    const opener = m[2] + quote;
    const afterOpen = lines[i].slice(m[0].length);
    const sameLineClose = afterOpen.indexOf(quote);
    if (sameLineClose !== -1) {
        return { start: i, end: i, opener, closer: quote, indent, inner: [afterOpen.slice(0, sameLineClose)] };
    }
    const inner = [afterOpen];
    for (let j = i + 1; j < lines.length; j++) {
        const close = lines[j].indexOf(quote);
        if (close !== -1) {
            inner.push(lines[j].slice(0, close));
            return { start: i, end: j, opener, closer: quote, indent, inner: dedent(inner, indent) };
        }
        inner.push(lines[j]);
    }
    return undefined;
}

function dedent(inner: string[], indent: string): string[] {
    return inner.map((l, n) => {
        if (n === 0) {
            return l;
        }
        if (l.startsWith(indent)) {
            return l.slice(indent.length);
        }
        return l.trimStart();
    });
}

export function planUpdate(document: string, cursorLine: number, opts: Options): UpdatePlan {
    const lines = splitLines(document);
    const header = headerForCursor(lines, cursorLine);
    if (header == undefined) {
        return { ok: false, reason: "autoDocstring: put the cursor on a def or class to update its docstring." };
    }
    const existing = findExistingDocstring(lines, header);
    if (existing == undefined) {
        const plan = planDocstring(document, header.start, opts);
        if (plan.ok === false) {
            return plan;
        }
        return { ok: true, edit: plan.edit, created: true };
    }

    // Regenerate for the current signature on a document without the old docstring.
    const virtual = [...lines.slice(0, existing.start), "", ...lines.slice(existing.end + 1)];
    const parts = parse(virtual.join("\n"), existing.start);
    const headerV = findHeaderAbove(virtual, existing.start);
    const indent = headerV ? bodyIndentation(virtual, headerV, existing.start, opts.defaultIndentation) : existing.indent;
    const generated = snippetToText(makeFactory(opts).generateDocstring(parts, ""));
    const quote = opts.quoteStyle;
    let body = generated.slice(quote.length, generated.length - quote.length);
    if (opts.startOnNewLine && body.startsWith("\n")) {
        body = body.slice(1);
    }
    const newInner = body.split("\n");
    const oldInner = existing.inner;
    const oldStartsOnNewLine = oldInner.length > 1 && oldInner[0].trim() === "";
    const merged = mergeDocstring(oldStartsOnNewLine ? oldInner.slice(1) : oldInner, newInner);

    const textLines = (oldStartsOnNewLine ? ["", ...merged] : merged).map((l, n) =>
        n === 0 || l === "" ? l : indent + l,
    );
    const last = textLines.length - 1;
    if (textLines[last].trim() === "") {
        textLines[last] = indent; // closing quotes on their own line
    }
    const text = indent + existing.opener + textLines.join("\n") + existing.closer;
    const endLine = lines[existing.end];
    const closeAt = endLine.indexOf(existing.closer, existing.start === existing.end ? lines[existing.start].indexOf(existing.opener) + existing.opener.length : 0);
    return {
        ok: true,
        created: false,
        edit: {
            startLine: existing.start,
            startChar: 0,
            endLine: existing.end,
            endChar: closeAt + existing.closer.length,
            text,
        },
    };
}

/**
 * #179 (setting `updateDocstringsOnSave`): the edits that bring every existing docstring of the file
 * in line with its signature. Only docstrings that already have a structured part (parameters,
 * returns, yields or raises) are touched, so a one-line summary docstring is never expanded on save.
 * Edits are returned bottom-up and never overlap.
 */
export function planUpdateAll(document: string, opts: Options): Edit[] {
    const lines = splitLines(document);
    const edits: Edit[] = [];
    for (let i = 0; i < lines.length; i++) {
        if (!/^\s*(?:async\s+def|def|class)\s/.test(lines[i])) {
            continue;
        }
        const header = headerContaining(lines, i);
        if (header == undefined || header.start !== i) {
            continue;
        }
        const existing = findExistingDocstring(lines, header);
        if (existing == undefined || !hasStructuredPart(existing.inner)) {
            continue;
        }
        const plan = planUpdate(document, header.start, opts);
        if (plan.ok === false || plan.created) {
            continue;
        }
        const e = plan.edit;
        const current = lines.slice(e.startLine, e.endLine + 1);
        current[current.length - 1] = current[current.length - 1].slice(0, e.endChar);
        current[0] = current[0].slice(e.startChar);
        if (current.join("\n") !== e.text) {
            edits.push(e);
        }
    }
    return edits.reverse();
}

function hasStructuredPart(inner: string[]): boolean {
    return splitDocstring(inner).blocks.some((b) => ["params", "returns", "yields", "raises"].includes(b.group));
}

// ---------------------------------------------------------------------------------------------
// Merging

interface Block {
    key: string;
    group: string; // params | returns | yields | raises | other
    lines: string[];
}

const SECTION = /^(args|arguments|parameters|params|keyword arguments|keyword args|other parameters|attributes|returns?|yields?|raises|exceptions?|examples?|notes?|warnings?|see also|references|todo|methods)\s*:?\s*$/i;
const DIRECTIVE = /^([:@\\])(\w+)(?:\s+([^\s:]+))?/;

function groupOf(name: string): string {
    const n = name.toLowerCase().replace(/:$/, "").trim();
    if (/^(args|arguments|parameters|params|param|parameter|arg|argument|keyword arguments|keyword args|key|keyword|other parameters|type|attributes)$/.test(n)) {
        return "params";
    }
    if (/^(returns?|rtype)$/.test(n)) {
        return "returns";
    }
    if (/^(yields?|ytype)$/.test(n)) {
        return "yields";
    }
    if (/^(raises?|exceptions?|except|throws?)$/.test(n)) {
        return "raises";
    }
    return "other:" + n;
}

interface Parsed {
    preamble: string[];
    blocks: Block[];
}

export function splitDocstring(inner: string[]): Parsed {
    const preamble: string[] = [];
    const blocks: Block[] = [];
    let section = "";
    let entryIndent = -1;
    let returnsIndex = 0;
    let current: Block | undefined;

    for (let i = 0; i < inner.length; i++) {
        const line = inner[i];
        const trimmed = line.trim();
        const indent = indentOf(line).length;

        if (isBlank(line)) {
            (current ? current.lines : preamble).push(line);
            continue;
        }

        const isUnderline = /^[-=]{3,}\s*$/.test(inner[i + 1] || "");
        if (indent === 0 && (SECTION.test(trimmed) || (isUnderline && /^[A-Za-z][\w ]*$/.test(trimmed)))) {
            section = groupOf(trimmed);
            entryIndent = -1;
            returnsIndex = 0;
            current = { key: "S:" + trimmed.toLowerCase().replace(/:$/, ""), group: section, lines: [line] };
            if (isUnderline) {
                current.lines.push(inner[++i]);
            }
            blocks.push(current);
            continue;
        }

        const directive = indent === 0 ? DIRECTIVE.exec(trimmed) : null;
        if (directive != null) {
            section = "";
            const group = groupOf(directive[2]);
            const name = (directive[3] || "").replace(/[:(].*$/, "");
            // `:param int x:` (one-line sphinx) puts the type first: the name is the last word before ':'
            const nameMatch = /^[:@\\]\w+\s+(?:[^:]*\s)?([\p{L}\p{N}_*]+)\s*:/u.exec(trimmed);
            const key = "D:" + directive[2].toLowerCase() + ":" + (nameMatch ? nameMatch[1] : name);
            current = { key, group, lines: [line] };
            blocks.push(current);
            continue;
        }

        if (section !== "" && (entryIndent === -1 || indent <= entryIndent)) {
            entryIndent = entryIndent === -1 ? indent : entryIndent;
            let name: string;
            if (section === "returns" || section === "yields") {
                name = "#" + returnsIndex++;
            } else {
                const m = /^\**([\p{L}\p{N}_.]+)/u.exec(trimmed);
                name = m ? m[1] : trimmed;
            }
            current = { key: "E:" + section + ":" + name, group: section, lines: [line] };
            blocks.push(current);
            continue;
        }

        (current ? current.lines : preamble).push(line);
    }
    return { preamble, blocks };
}

function trimTrailingBlank(lines: string[]): string[] {
    let end = lines.length;
    while (end > 0 && isBlank(lines[end - 1])) {
        end--;
    }
    return lines.slice(0, end);
}

function trailingBlanks(lines: string[]): string[] {
    return lines.slice(trimTrailingBlank(lines).length);
}

/** Merges an old docstring into a freshly generated one (both dedented, without quotes). */
export function mergeDocstring(oldInner: string[], newInner: string[]): string[] {
    const oldP = splitDocstring(oldInner);
    const newP = splitDocstring(newInner);
    const out: string[] = [];

    const oldPre = trimTrailingBlank(oldP.preamble);
    if (oldPre.some((l) => !isBlank(l))) {
        out.push(...oldPre, ...(newP.blocks.length ? trailingBlanksAtLeastOne(newP.preamble) : trailingBlanks(newP.preamble)));
    } else {
        out.push(...newP.preamble);
    }

    const oldByKey = new Map<string, Block>();
    for (const b of oldP.blocks) {
        if (!oldByKey.has(b.key)) {
            oldByKey.set(b.key, b);
        }
    }
    const used = new Set<string>();
    const newKeys = new Set(newP.blocks.map((b) => b.key));
    for (const b of newP.blocks) {
        const old = oldByKey.get(b.key);
        if (old != undefined && !b.key.startsWith("S:")) {
            used.add(b.key);
            out.push(...trimTrailingBlank(old.lines), ...trailingBlanks(b.lines));
        } else {
            if (old != undefined) {
                used.add(b.key);
            }
            out.push(...b.lines);
        }
    }

    // Sections the generator does not produce (Examples, Notes, custom directives...) are kept.
    const extra: string[] = [];
    let keepingSection = false;
    for (const b of oldP.blocks) {
        if (b.key.startsWith("S:")) {
            keepingSection = b.group.startsWith("other:") && !newKeys.has(b.key);
        }
        if (used.has(b.key)) {
            continue;
        }
        if (keepingSection || (b.key.startsWith("D:") && b.group.startsWith("other:"))) {
            extra.push(...b.lines);
        }
    }
    if (extra.length) {
        const body = trimTrailingBlank(out);
        const closing = trailingBlanks(out);
        out.length = 0;
        out.push(...body, "", ...trimTrailingBlank(extra), ...closing);
    }
    return out;
}

function trailingBlanksAtLeastOne(lines: string[]): string[] {
    const t = trailingBlanks(lines);
    return t.length ? t : [""];
}
