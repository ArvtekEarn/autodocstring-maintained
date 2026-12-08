import { bodyIndentation, findHeaderAbove, splitLines } from "./definition";

/**
 * Indentation of a docstring inserted at `linePosition`: the body's own indentation when the
 * function has a body (#315), else the header's plus one level; "" at module level (#152).
 */
export function getDocstringIndentation(
    document: string,
    linePosition: number,
    defaultIndentation: string,
): string {
    const lines = splitLines(document);
    const header = findHeaderAbove(lines, linePosition);
    if (header == undefined) {
        return "";
    }
    return bodyIndentation(lines, header, linePosition, defaultIndentation);
}
