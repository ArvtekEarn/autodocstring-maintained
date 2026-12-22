import { guessType } from ".";
import { splitParameter } from "./utilities";
import {
    Argument,
    Decorator,
    DocstringParts,
    Exception,
    KeywordArgument,
    ReturnElement,
    Returns,
    Yields,
} from "../docstring_parts";

export function parseParameters(
    parameterTokens: string[],
    body: string[],
    functionName: string,
): DocstringParts {
    return {
        name: functionName,
        decorators: parseDecorators(parameterTokens),
        args: parseArguments(parameterTokens),
        kwargs: parseKeywordArguments(parameterTokens),
        returns: parseReturn(parameterTokens, body),
        yields: parseYields(parameterTokens, body),
        exceptions: parseExceptions(body),
    };
}

function parseDecorators(parameters: string[]): Decorator[] {
    const decorators: Decorator[] = [];
    const pattern = /^@(\w+)/;

    for (const param of parameters) {
        const match = param.trim().match(pattern);

        if (match == null) {
            continue;
        }

        decorators.push({
            name: match[1],
        });
    }

    return decorators;
}

function parseArguments(parameters: string[]): Argument[] {
    const args: Argument[] = [];
    const excludedArgs = ["self", "cls"];

    for (const param of parameters) {
        // #171: `*args` and `**kwargs` (with or without a type hint) are documented in signature
        // order under their starred names. A bare `*` or `/` is not a parameter.
        const star = starParameter(param);
        if (star != undefined) {
            args.push({ var: star.prefix + star.name, type: star.annotation });
            continue;
        }

        const split = splitParameter(param);

        if (split == undefined || split.default != undefined || inArray(split.name, excludedArgs)) {
            continue;
        }

        args.push({
            var: split.name,
            type: guessType(param),
        });
    }

    return args;
}

/** `*args: int` -> { prefix: "*", name: "args", annotation: "int" }; undefined for anything else. */
export function starParameter(param: string): { prefix: string; name: string; annotation?: string } | undefined {
    const m = /^(\*{1,2})([\p{L}_][\p{L}\p{N}_]*)\s*(?::\s*([\s\S]+))?$/u.exec(param.trim());
    if (m == undefined) {
        return undefined;
    }
    let annotation = m[3] == undefined ? undefined : normalizeType(m[3]);
    const quoted = annotation == undefined ? null : /^(["'])(.*)\1$/.exec(annotation);
    if (quoted && !quoted[2].includes(quoted[1])) {
        annotation = quoted[2];
    }
    return { prefix: m[1], name: m[2], annotation: annotation === "" ? undefined : annotation };
}

function parseKeywordArguments(parameters: string[]): KeywordArgument[] {
    const kwargs: KeywordArgument[] = [];

    for (const param of parameters) {
        const split = splitParameter(param);

        if (split == undefined || split.default == undefined) {
            continue;
        }

        kwargs.push({
            var: split.name,
            default: split.default,
            type: guessType(param),
        });
    }

    return kwargs;
}

function parseReturn(parameters: string[], body: string[]): Returns {
    const returnType = parseReturnFromDefinition(parameters);

    if (returnType == null || isIterator(returnType.type)) {
        const fromBody = parseFromBody(body, "return") as Returns;
        if (fromBody != undefined) {
            const names = returnedNames(body);
            if (names != undefined) {
                fromBody.elements = names.map((name) => ({ var: name, type: undefined }));
            }
        }
        return fromBody;
    }

    const elements = tupleElements(returnType.type, body);
    if (elements != undefined) {
        returnType.elements = elements;
    }
    return returnType;
}

/**
 * #62: `-> Tuple[int, str]` / `-> tuple[int, str]` gives one return value per element (not `Tuple[int, ...]`),
 * named after the variables of a matching `return a, b` statement when there is one.
 */
function tupleElements(type: string, body: string[]): ReturnElement[] | undefined {
    const match = /^(?:typing\.)?[Tt]uple\[(.*)\]$/.exec(type);
    if (match == null) {
        return undefined;
    }
    const types = splitTopLevel(match[1]);
    if (types.length < 2 || types.some((t) => t === "" || t === "...")) {
        return undefined;
    }
    const names = returnedNames(body);
    return types.map((t, i) => ({
        var: names != undefined && names.length === types.length ? names[i] : undefined,
        type: t,
    }));
}

/**
 * #62: names of a `return a, b` (or `return (a, b)`) statement whose values are all plain names.
 * Undefined when there is none, or when two such statements disagree.
 */
function returnedNames(body: string[]): string[] | undefined {
    let found: string[] | undefined;
    for (const line of body) {
        const match = /^\s*return\s+\(?\s*([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)+)\s*,?\s*\)?\s*(?:#.*)?$/.exec(line);
        if (match == null) {
            continue;
        }
        const names = match[1].split(",").map((n) => n.trim());
        if (found != undefined && found.join(",") !== names.join(",")) {
            return undefined;
        }
        found = names;
    }
    return found;
}

/** Splits `int, Dict[str, int], str` on the commas that are not inside brackets or quotes. */
function splitTopLevel(text: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let quote = "";
    let current = "";
    for (const ch of text) {
        if (quote) {
            if (ch === quote) {
                quote = "";
            }
        } else if (ch === '"' || ch === "'") {
            quote = ch;
        } else if ("[({".includes(ch)) {
            depth++;
        } else if ("])}".includes(ch)) {
            depth--;
        } else if (ch === "," && depth === 0) {
            parts.push(current.trim());
            current = "";
            continue;
        }
        current += ch;
    }
    parts.push(current.trim());
    return parts;
}

function parseYields(parameters: string[], body: string[]): Yields {
    const returnType = parseReturnFromDefinition(parameters);

    if (returnType != null && isIterator(returnType.type)) {
        return returnType as Yields;
    }

    // To account for functions that yield but don't have a yield signature
    const yieldType = returnType ? returnType.type : undefined;
    const yieldInBody = parseFromBody(body, "yield");

    if (yieldInBody != null && yieldType != undefined) {
        yieldInBody.type = `Iterator[${yieldType}]`;
    }

    return yieldInBody;
}

function parseReturnFromDefinition(parameters: string[]): Returns | null {
    const pattern = /^->\s*([\s\S]+)$/;

    for (const param of parameters) {
        const match = param.trim().match(pattern);

        if (match == null) {
            continue;
        }

        let type = normalizeType(match[1]);
        const quoted = /^(["'])(.*)\1$/.exec(type);
        if (quoted && !quoted[2].includes(quoted[1])) {
            type = quoted[2];
        }

        // Skip "-> None" annotations
        return type === "None" ? null : { type };
    }

    return null;
}

/** Collapses the whitespace that multi-line annotations leave inside brackets. */
export function normalizeType(type: string): string {
    return type
        .replace(/\s+/g, " ")
        .replace(/([\[(])\s+/g, "$1")
        .replace(/\s+([\])])/g, "$1")
        .trim();
}

function parseExceptions(body: string[]): Exception[] {
    const exceptions: Exception[] = [];
    const pattern = /(?<!#.*)raise\s+([\w.]+)/;

    for (const line of body) {
        const match = line.match(pattern);

        if (match == null) {
            continue;
        }

        // #250: an exception raised in several places is listed once.
        if (!exceptions.some((e) => e.type === match[1])) {
            exceptions.push({ type: match[1] });
        }
    }

    return exceptions;
}

export function inArray<type>(item: type, array: type[]) {
    return array.some((x) => item === x);
}

/** #278: only the keyword counts, not `strength_yield = 5` or a string that says "return ...". */
function parseFromBody(body: string[], keyword: "return" | "yield"): Returns | Yields {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}_.])${keyword}\\s+[^\\s=:,)\\]}]`, "u");
    for (const line of body) {
        const match = line.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""').match(pattern);

        if (match == null) {
            continue;
        }

        return { type: undefined };
    }

    return undefined;
}

function isIterator(type: string): boolean {
    return type.startsWith("Generator") || type.startsWith("Iterator");
}
