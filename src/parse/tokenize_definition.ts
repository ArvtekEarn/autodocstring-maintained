import { splitParameter } from "./utilities";

export function tokenizeDefinition(functionDefinition: string): string[] {
    const split = splitDefinition(functionDefinition);
    if (split == undefined) {
        return [];
    }

    const tokens = tokenizeParameterString(split.parameters);

    if (split.returns != undefined) {
        tokens.push(split.returns);
    }

    return tokens;
}

/**
 * Splits `def name(params) -> ret:` into the parameter string and the `-> ret` part, matching
 * brackets and quotes, so return annotations may hold quotes, nested forward references and
 * parentheses (#248, #287).
 */
function splitDefinition(definition: string): { parameters: string; returns?: string } | undefined {
    const head = /(?:def|class)\s+[\p{L}_][\p{L}\p{N}_]*\s*(?:\[[^\]]*\]\s*)?\(/u.exec(definition);
    if (head == undefined) {
        return undefined;
    }
    const open = head.index + head[0].length - 1;
    let depth = 0;
    let quote = "";
    let close = -1;
    for (let i = open; i < definition.length; i++) {
        const c = definition[i];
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
            if (depth === 0) {
                close = i;
                break;
            }
        }
    }
    if (close === -1) {
        return undefined;
    }
    const rest = /^\s*(->\s*[\s\S]+?)?\s*:\s*(?:#.*)?$/.exec(definition.slice(close + 1));
    if (rest == undefined) {
        return undefined;
    }
    return {
        parameters: definition.slice(open + 1, close),
        returns: rest[1] == undefined ? undefined : rest[1].replace(/\s+/g, " ").trim(),
    };
}

/** One parameter: `arg` without its top-level spaces, `spaced` with them. */
interface Token {
    arg: string;
    spaced: string;
}

function tokenizeParameterString(parameterString: string): string[] {
    const stack: string[] = [];
    const parameters: Token[] = [];
    let arg = "";
    let spaced = ""; // same text, with the top-level spaces that a default value needs (#286)

    let position = parameterString.length - 1;

    while (position >= 0) {
        const top = stack[stack.length - 1];
        let char = parameterString.charAt(position);
        const original = char;

        /* todo
            '<' char,
            error management
        */
        switch (true) {
            // 1. Check for top level comma and push arg to array
            case char === "," && stack.length === 0:
                parameters.unshift({ arg, spaced });
                arg = "";
                spaced = "";
                position -= 1;
                continue;

            // 2. Check for closing double or single quote of string
            case char === '"' && top === '"':
            case char === "'" && top === "'":
                stack.pop();
                break;

            // 3.  Do nothing if quote at the top of stack
            case top === '"':
            case top === "'":
                break;

            // 4. Push single and double quotes to stack
            case char === '"':
            case char === "'":
                stack.push(char);
                break;

            // 5. Check for closing of tuples, arrays, or dicts
            case char === "(" && top === ")":
            case char === "[" && top === "]":
            case char === "{" && top === "}":
                stack.pop();
                break;

            // 6. Do nothing if closing char but no matching char on stack
            case char === "(":
            case char === "[":
            case char === "{":
                break;

            // 7. Push opening char to stack
            case char === ")":
            case char === "]":
            case char === "}":
                stack.push(char);
                break;

            // 8. Disregard whitespace at top level of stack
            case char === " " && stack.length === 0:
            case char === "\n" && stack.length === 0:
            case char === "\t" && stack.length === 0:
                spaced = " " + spaced.trimStart();
                position -= 1;
                continue;

            // 9. Surround pipe character with whitespace
            case char === "|":
                char = ` ${char}`;
                arg = ` ${arg}`;
                break;
        }

        arg = char + arg;
        spaced = original + spaced;
        position -= 1;
    }

    if (arg.length > 0) {
        parameters.unshift({ arg, spaced });
    }

    return joinLambdas(parameters).map(withSpacedDefault);
}

/** #286: keeps the spaces of a default value: `"a" if x else "b"`, not `"a"ifxelse"b"`. */
function withSpacedDefault({ arg, spaced }: Token): string {
    const compact = splitParameter(arg);
    const original = splitParameter(spaced);
    if (!compact?.default || !original?.default) {
        return arg;
    }
    return arg.slice(0, arg.length - compact.default.length) + original.default;
}

/** The commas between the parameters of a `lambda` default do not separate the function's parameters. */
function joinLambdas(tokens: Token[]): Token[] {
    const joined: Token[] = [];
    for (const token of tokens) {
        const last = joined[joined.length - 1];
        if (last != undefined && endsInsideLambda(splitParameter(last.spaced)?.default)) {
            last.arg += `,${token.arg}`;
            last.spaced += `,${token.spaced}`;
        } else {
            joined.push(token);
        }
    }
    return joined;
}

/** True for `lambda x`: a top-level lambda whose `:` has not come yet. */
function endsInsideLambda(value: string | undefined): boolean {
    if (value == undefined) {
        return false;
    }
    let text = value.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, "");
    for (let before = ""; before !== text; ) {
        before = text;
        text = text.replace(/\([^()[\]{}]*\)|\[[^()[\]{}]*\]|\{[^()[\]{}]*\}/g, "");
    }
    return /(?<![\w.])lambda(?!\w)[^:]*$/.test(text);
}
