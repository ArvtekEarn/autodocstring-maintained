// Locating the def/class header above the cursor, class members and module-top detection.
// Added in the maintained fork (1.0.0): replaces the "last `def` anywhere above" search of 0.6.x,
// which matched `def`/`class` inside strings (#190) and generated docstrings in the wrong place (#317).

const DEF_START = /^\s*(?:async\s+def|def|class)\s/;

export function splitLines(document: string): string[] {
    return document.split("\n").map((l) => l.replace(/\r$/, ""));
}

export function isBlank(line: string | undefined): boolean {
    return line == undefined || line.trim() === "";
}

export function isCommentLine(line: string): boolean {
    return line.trim().startsWith("#");
}

export function indentOf(line: string): string {
    const m = line.match(/^[ \t]*/);
    return m ? m[0] : "";
}

/** Removes a trailing `# comment`, ignoring `#` inside string literals. */
export function stripComment(line: string): string {
    let quote = "";
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (quote) {
            if (c === "\\") {
                i++;
            } else if (c === quote) {
                quote = "";
            }
        } else if (c === '"' || c === "'") {
            quote = c;
        } else if (c === "#") {
            return line.slice(0, i);
        }
    }
    return line;
}

/** Net bracket depth change of a line, ignoring brackets in strings and comments. */
function bracketDelta(line: string): number {
    let depth = 0;
    let quote = "";
    const s = stripComment(line);
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (quote) {
            if (c === "\\") {
                i++;
            } else if (c === quote) {
                quote = "";
            }
        } else if (c === '"' || c === "'") {
            quote = c;
        } else if ("([{".includes(c)) {
            depth++;
        } else if (")]}".includes(c)) {
            depth--;
        }
    }
    return depth;
}

export interface HeaderRange {
    start: number; // line of `def` / `class`
    end: number; // line ending with `:`
}

/**
 * Finds the def/class header whose last line is directly above `positionLine`
 * (comment-only lines in between are allowed). Returns undefined when the line above is blank,
 * or is not the end of a def/class header.
 */
export function findHeaderAbove(lines: string[], positionLine: number): HeaderRange | undefined {
    let end = positionLine - 1;
    while (end >= 0 && isCommentLine(lines[end])) {
        end--;
    }
    if (end < 0 || isBlank(lines[end])) {
        return undefined;
    }
    if (!stripComment(lines[end]).trimEnd().endsWith(":")) {
        return undefined;
    }
    for (let start = end; start >= 0 && start >= end - 200; start--) {
        const line = lines[start];
        if (DEF_START.test(line)) {
            // The header is valid if brackets balance from start to end.
            let depth = 0;
            for (let k = start; k <= end; k++) {
                depth += bracketDelta(lines[k]);
            }
            return depth === 0 ? { start, end } : undefined;
        }
        if (start < end && !isBlank(line) && !isCommentLine(line)) {
            const code = stripComment(line).trimEnd();
            // Another block ended here: we are not inside a multi-line signature.
            if (code.endsWith(":") && bracketDelta(line) >= 0 && !/[([{,]\s*$/.test(code)) {
                return undefined;
            }
        }
    }
    return undefined;
}

/** If `line` is inside a def/class header (e.g. the cursor is on the `def` line), its range. */
export function headerContaining(lines: string[], line: number): HeaderRange | undefined {
    for (let start = line; start >= 0 && start >= line - 50; start--) {
        if (DEF_START.test(lines[start])) {
            let depth = 0;
            for (let k = start; k < lines.length && k <= start + 200; k++) {
                depth += bracketDelta(lines[k]);
                if (depth <= 0 && stripComment(lines[k]).trimEnd().endsWith(":")) {
                    return k >= line ? { start, end: k } : undefined;
                }
            }
            return undefined;
        }
        if (start < line && stripComment(lines[start]).trimEnd().endsWith(":")) {
            return undefined;
        }
    }
    return undefined;
}

/**
 * True when only blank lines, comments (shebang, encoding, licence) are above `positionLine`:
 * the place for a module docstring (PEP 257).
 */
export function isModuleTop(lines: string[], positionLine: number): boolean {
    for (let i = 0; i < positionLine && i < lines.length; i++) {
        if (!isBlank(lines[i]) && !isCommentLine(lines[i])) {
            return false;
        }
    }
    return true;
}

/**
 * Indentation for a docstring under the header: the indentation of the first code line of the body
 * when there is one (#315), else the header's indentation plus one level.
 */
export function bodyIndentation(
    lines: string[],
    header: HeaderRange,
    positionLine: number,
    defaultIndentation: string,
): string {
    const headerIndent = indentOf(lines[header.start]);
    for (let i = positionLine; i < lines.length; i++) {
        const line = lines[i];
        if (isBlank(line) || isCommentLine(line)) {
            continue;
        }
        const ind = indentOf(line);
        if (ind.length > headerIndent.length && ind.startsWith(headerIndent)) {
            return ind;
        }
        break;
    }
    return headerIndent + defaultIndentation;
}

/** Raw lines of the block body under a header (stops at the first line indented at or below the header). */
export function blockBody(lines: string[], header: HeaderRange): string[] {
    const headerIndent = indentOf(lines[header.start]).length;
    const body: string[] = [];
    for (let i = header.end + 1; i < lines.length; i++) {
        const line = lines[i];
        if (!isBlank(line) && !isCommentLine(line) && indentOf(line).length <= headerIndent) {
            break;
        }
        body.push(line);
    }
    return body;
}

/** The `__init__` header of a class body (joined on one line), or undefined. */
export function findInitHeader(body: string[]): { definition: string; body: string[] } | undefined {
    const base = baseIndent(body);
    for (let i = 0; i < body.length; i++) {
        const line = body[i];
        if (indentOf(line).length === base && /^\s*def\s+__init__\s*\(/.test(line)) {
            const header = findHeaderEnd(body, i);
            if (header == undefined) {
                return undefined;
            }
            const definition = body
                .slice(i, header + 1)
                .map((l) => stripComment(l).trim().replace(/\\$/, "").trim())
                .filter((l) => l !== "")
                .join(" ");
            const initBody = blockBody(body, { start: i, end: header });
            return { definition, body: initBody.map((l) => l.trim()).filter((l) => l && !l.startsWith("#")) };
        }
    }
    return undefined;
}

function findHeaderEnd(lines: string[], start: number): number | undefined {
    let depth = 0;
    for (let k = start; k < lines.length && k <= start + 200; k++) {
        depth += bracketDelta(lines[k]);
        if (depth <= 0 && stripComment(lines[k]).trimEnd().endsWith(":")) {
            return k;
        }
    }
    return undefined;
}

function baseIndent(body: string[]): number {
    for (const line of body) {
        if (!isBlank(line) && !isCommentLine(line)) {
            return indentOf(line).length;
        }
    }
    return 0;
}

/**
 * Annotated class-level fields (`name: type` or `name: type = default`) at the first level of a class
 * body: dataclasses, attrs, pydantic models, NamedTuple, TypedDict (#170). ClassVar fields are skipped.
 */
export function classFields(body: string[]): string[] {
    const base = baseIndent(body);
    const fields: string[] = [];
    const pattern = /^[\p{L}_][\p{L}\p{N}_]*\s*:\s*\S/u;
    for (const line of body) {
        if (isBlank(line) || indentOf(line).length !== base) {
            continue;
        }
        const code = stripComment(line).trim();
        if (/^(?:async\s+def|def|class|if|elif|else|for|while|try|except|finally|with|match|case|lambda)\b/.test(code)) {
            continue;
        }
        if (pattern.test(code) && !/:\s*(?:typing\.)?ClassVar\b/.test(code) && !code.startsWith("_")) {
            fields.push(code);
        }
    }
    return fields;
}
