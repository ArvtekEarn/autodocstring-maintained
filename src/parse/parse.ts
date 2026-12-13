import { getBody, getDefinition, getFunctionName, parseParameters, tokenizeDefinition } from ".";
import { DocstringParts } from "../docstring_parts";
import {
    blockBody,
    classFields,
    findHeaderAbove,
    findInitHeader,
    isModuleTop,
    splitLines,
} from "./definition";
import { splitParameter } from "./utilities";
import { starParameter } from "./parse_parameters";

export function parse(document: string, positionLine: number): DocstringParts {
    const lines = splitLines(document);
    const header = findHeaderAbove(lines, positionLine);

    if (header == undefined) {
        const kind = isModuleTop(lines, positionLine) ? "module" : "none";
        return emptyParts(kind);
    }

    const definition = getDefinition(document, positionLine);
    const functionName = getFunctionName(definition);

    if (/^class\s/.test(definition)) {
        return parseClass(lines, header, functionName);
    }

    const body = getBody(document, positionLine);
    const parameterTokens = tokenizeDefinition(definition);
    const docstringParts = parseParameters(parameterTokens, body, functionName);
    markHinted(docstringParts, parameterTokens);
    docstringParts.kind = "function";
    return docstringParts;
}

/**
 * Class docstring (#27, #246): the parameters of `__init__`, or else the annotated fields of a
 * dataclass / attrs / pydantic / NamedTuple class (#170). Base classes are not parameters.
 */
function parseClass(
    lines: string[],
    header: { start: number; end: number },
    name: string,
): DocstringParts {
    const body = blockBody(lines, header);
    const init = findInitHeader(body);
    let tokens: string[];
    let exceptionBody: string[] = [];
    if (init != undefined) {
        tokens = tokenizeDefinition(init.definition).filter((t) => !t.trim().startsWith("->"));
        exceptionBody = init.body;
    } else {
        tokens = classFields(body);
    }
    const parts = parseParameters(tokens, exceptionBody, name);
    parts.returns = undefined;
    parts.yields = undefined;
    markHinted(parts, tokens);
    parts.kind = "class";
    return parts;
}

function markHinted(parts: DocstringParts, tokens: string[]): void {
    const hinted = new Set<string>();
    for (const token of tokens) {
        const split = splitParameter(token);
        if (split != undefined && split.annotation) {
            hinted.add(split.name);
        }
        const star = starParameter(token);
        if (star != undefined && star.annotation) {
            hinted.add(star.prefix + star.name);
        }
    }
    for (const arg of [...parts.args, ...parts.kwargs]) {
        if (hinted.has(arg.var)) {
            arg.hinted = true;
        }
    }
    const hasReturnHint = tokens.some((t) => t.trim().startsWith("->"));
    if (hasReturnHint && parts.returns != undefined && parts.returns.type != undefined) {
        parts.returns.hinted = true;
    }
    if (hasReturnHint && parts.yields != undefined && parts.yields.type != undefined) {
        parts.yields.hinted = true;
    }
}

function emptyParts(kind: "module" | "none"): DocstringParts {
    return {
        kind,
        name: "",
        decorators: [],
        args: [],
        kwargs: [],
        exceptions: [],
        returns: undefined,
        yields: undefined,
    };
}
