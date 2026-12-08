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

function tokenizeParameterString(parameterString: string): string[] {
    const stack: string[] = [];
    const parameters: string[] = [];
    let arg = "";

    let position = parameterString.length - 1;

    while (position >= 0) {
        const top = stack[stack.length - 1];
        let char = parameterString.charAt(position);

        /* todo
            '<' char,
            error management
        */
        switch (true) {
            // 1. Check for top level comma and push arg to array
            case char === "," && stack.length === 0:
                parameters.unshift(arg);
                arg = "";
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
                position -= 1;
                continue;

            // 9. Surround pipe character with whitespace
            case char === "|":
                char = ` ${char}`;
                arg = ` ${arg}`;
                break;
        }

        arg = char + arg;
        position -= 1;
    }

    if (arg.length > 0) {
        parameters.unshift(arg);
    }

    return parameters;
}
