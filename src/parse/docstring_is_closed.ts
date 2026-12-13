import { blankLine, indentationOf } from "./utilities";
import { findHeaderAbove } from "./definition";

export function docstringIsClosed(
    document: string,
    linePosition: number,
    charPosition: number,
    quoteStyle: string,
): boolean {
    const lines = document.split("\n");

    if (quotesCloseExistingDocstring(lines, linePosition, charPosition, quoteStyle)) {
        return true;
    }

    if (quotesOpenExistingDocstring(lines, linePosition, charPosition, quoteStyle)) {
        return true;
    }

    return false;
}

function quotesCloseExistingDocstring(
    lines: string[],
    linePosition: number,
    charPosition: number,
    quoteStyle: string,
): boolean {
    const linesBeforePosition = sliceUpToPosition(lines, linePosition, charPosition);
    let numberOfTripleQuotes = 0;

    for (const line of linesBeforePosition.reverse()) {
        if (line.includes("def ") || line.includes("class ")) {
            break;
        }
        if (line.trim().startsWith("#")) {
            continue; // #253: quotes inside a comment line are not a docstring
        }

        numberOfTripleQuotes += occurrences(line, quoteStyle);
    }

    return numberOfTripleQuotes % 2 === 0;
}

/**
 * True when the quotes just typed open text that is closed further down: the user is typing the
 * opening quotes of an existing docstring. Maintained fork (#311, #238, #68): a triple-quoted
 * string elsewhere in the body (`query = """..."""`) no longer blocks generation; only a line
 * that closes a docstring (an odd number of quotes, not opening an assignment, call or return)
 * counts.
 */
function quotesOpenExistingDocstring(
    lines: string[],
    linePosition: number,
    charPosition: number,
    quoteStyle: string,
): boolean {
    const linesAfterPosition = sliceFromPosition(lines, linePosition, charPosition);
    // The body of the def/class is indented deeper than its header, even when the quotes are typed
    // at column 0 on an empty line (#253).
    const header = findHeaderAbove(lines, linePosition);
    const originalIndentation = Math.max(
        indentationOf(lines[linePosition]),
        header == undefined ? 0 : indentationOf(lines[header.start]) + 1,
    );

    // Need to check first line separately because indentation was sliced off
    if (linesAfterPosition[0].includes(quoteStyle)) {
        return true;
    }

    for (const line of linesAfterPosition.slice(1)) {
        // #253: a line indented less than the quotes ends the block first, so a module-level
        // string further down ("""SQL...""") no longer looks like the end of a docstring; and a
        // comment line holding quotes is skipped.
        if (!blankLine(line) && indentationOf(line) < originalIndentation) {
            return false;
        }
        if (line.trim().startsWith("#")) {
            continue;
        }
        const count = occurrences(line, quoteStyle);
        if (count > 0) {
            if (count % 2 === 0) {
                // A complete string on one line (x = """a"""): code, not the end of a docstring.
                return false;
            }
            const before = line.slice(0, line.indexOf(quoteStyle));
            if (/(?:[=(\[{,:]|\breturn|\byield|\bprint)\s*[rRbBuUfF]{0,2}\s*$/.test(before)) {
                // Opens a new string in code: the text we are typing is not a docstring opener.
                return false;
            }
            return true;
        }

        if (
            (!blankLine(line) && indentationOf(line) < originalIndentation) ||
            line.includes("def ") ||
            line.includes("class ")
        ) {
            return false;
        }
    }

    return false;
}

function sliceUpToPosition(lines: string[], linePosition: number, charPosition: number): string[] {
    const slicedDocument = lines.slice(0, linePosition);
    slicedDocument.push(lines[linePosition].slice(0, charPosition));

    return slicedDocument;
}

function sliceFromPosition(lines: string[], linePosition: number, charPosition: number): string[] {
    let slicedDocument = [lines[linePosition].slice(charPosition)];
    slicedDocument = slicedDocument.concat(lines.slice(linePosition + 1));

    return slicedDocument;
}

function occurrences(str: string, word: string): number {
    return str.split(word).length - 1;
}
