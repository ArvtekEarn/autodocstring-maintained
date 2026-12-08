import { preprocessLines } from "./utilities";
import { findHeaderAbove, splitLines } from "./definition";

/**
 * The def/class header ending on the line above `linePosition`, joined on one line,
 * or "" when there is none (blank line above, or not under a header).
 */
export function getDefinition(document: string, linePosition: number): string {
    const lines = splitLines(document);
    const header = findHeaderAbove(lines, linePosition);
    if (header == undefined) {
        return "";
    }
    return preprocessLines(lines.slice(header.start, header.end + 1)).join(" ").trim();
}
