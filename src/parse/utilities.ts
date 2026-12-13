export function getIndentation(line: string): string {
    const whiteSpaceMatches = line.match(/^[^\S\r]+/);

    if (whiteSpaceMatches == undefined) {
        return "";
    }

    return whiteSpaceMatches[0];
}

/**
 * Preprocess an array of lines.
 * For example trim spaces and discard comments
 *
 * @param lines The lines to preprocess.
 */
export function preprocessLines(lines: string[]): string[] {
    return lines.filter((line) => !line.trim().startsWith("#")).map((line) => joinableLine(line));
}

/**
 * One line of a def/class header, ready to be joined with the others: trimmed, without a trailing
 * `# comment` (#160: a comment after a parameter in a multi-line signature, even one holding a
 * bracket, no longer hides the parameters) and without a `\` line continuation (#182).
 */
export function joinableLine(line: string): string {
    return stripTrailingComment(line).trim().replace(/\\$/, "").trim();
}

/** Removes a trailing `# comment`, ignoring `#` inside string literals. */
function stripTrailingComment(line: string): string {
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

export function indentationOf(line: string): number {
    return getIndentation(line).length;
}

export function blankLine(line: string): boolean {
    return line.match(/[^\s]/) == undefined;
}

export function getDefaultIndentation(useSpaces: boolean, tabSize: number): string {
    if (!useSpaces) {
        return "\t";
    }

    return " ".repeat(tabSize);
}

export interface SplitParameter {
    name: string;
    annotation?: string;
    default?: string;
}

/**
 * Splits one parameter token (`name: type = default`) at its top-level `:` and `=`, ignoring
 * those inside brackets and strings (`x: Literal["a=b"]`, `d: dict = {1: 2}`).
 * Returns undefined for `*`, `/`, `*args`, `**kwargs`, return annotations and decorators.
 */
export function splitParameter(param: string): SplitParameter | undefined {
    const text = param.trim();
    const nameMatch = /^([\p{L}_][\p{L}\p{N}_]*)/u.exec(text);
    if (nameMatch == undefined) {
        return undefined;
    }
    let colon = -1;
    let equals = -1;
    let depth = 0;
    let quote = "";
    for (let i = nameMatch[0].length; i < text.length; i++) {
        const c = text[i];
        if (quote) {
            if (c === "\\") {
                i++;
            } else if (c === quote) {
                quote = "";
            }
            continue;
        }
        if (c === '"' || c === "'") {
            quote = c;
        } else if ("([{".includes(c)) {
            depth++;
        } else if (")]}".includes(c)) {
            depth--;
        } else if (depth === 0 && c === ":" && colon === -1 && equals === -1) {
            colon = i;
        } else if (depth === 0 && c === "=" && text[i + 1] !== "=" && !"=!<>".includes(text[i - 1])) {
            equals = i;
            break;
        }
    }
    const annotationEnd = equals === -1 ? text.length : equals;
    const result: SplitParameter = { name: nameMatch[1] };
    if (colon !== -1) {
        result.annotation = text.slice(colon + 1, annotationEnd).trim();
    }
    if (equals !== -1) {
        result.default = text.slice(equals + 1).trim();
    }
    return result;
}
