import { splitParameter } from "./utilities";
import { normalizeType } from "./parse_parameters";

export function guessType(parameter: string): string {
    parameter = parameter.trim();
    const split = splitParameter(parameter);

    if (split != undefined && split.annotation) {
        return getTypeFromTypeHint(split.annotation);
    }

    if (split != undefined && split.default != undefined) {
        return guessTypeFromDefaultValue(split.default.trim());
    }

    return guessTypeFromName(parameter);
}

function getTypeFromTypeHint(annotation: string): string {
    let type = normalizeType(annotation);
    // Remove enclosing quotes of a forward reference: "Foo" -> Foo
    const quoted = /^(["'])(.*)\1$/.exec(type);
    if (quoted && !quoted[2].includes(quoted[1])) {
        type = quoted[2];
    }

    return type === "" ? undefined : type;
}

function guessTypeFromDefaultValue(defaultValue: string): string {
    if (isInteger(defaultValue)) {
        return "int";
    }

    if (isFloat(defaultValue)) {
        return "float";
    }

    if (isHexadecimal(defaultValue)) {
        return "hexadecimal";
    }

    if (isString(defaultValue)) {
        return "str";
    }

    if (isBool(defaultValue)) {
        return "bool";
    }

    if (isList(defaultValue)) {
        return "list";
    }

    if (isTuple(defaultValue)) {
        return "tuple";
    }

    if (isDict(defaultValue)) {
        return "dict";
    }

    if (isRegexp(defaultValue)) {
        return "regexp";
    }

    if (isUnicode(defaultValue)) {
        return "unicode";
    }

    if (isBytes(defaultValue)) {
        return "bytes";
    }

    if (isFunction(defaultValue)) {
        return "function";
    }

    return undefined;
}

function guessTypeFromName(parameter: string): string {
    if (parameter.startsWith("is") || parameter.startsWith("has")) {
        return "bool";
    }

    if (inArray(parameter, ["cb", "callback", "done", "next", "fn"])) {
        return "function";
    }

    return undefined;
}

function isInteger(value: string): boolean {
    const pattern = /^[-+]?[0-9]+$/;
    return pattern.test(value);
}

function isFloat(value: string): boolean {
    const pattern = /^[-+]?[0-9]*\.[0-9]+$/;
    return pattern.test(value);
}

function isHexadecimal(value: string): boolean {
    const pattern = /^[-+]?0x[0-9abcdef]+/;
    return pattern.test(value);
}

function isString(value: string): boolean {
    const pattern = /^\".*\"$|^\'.*\'$/;
    return pattern.test(value);
}

function isBool(value: string): boolean {
    const pattern = /^True$|^False$/;
    return pattern.test(value);
}

function isList(value: string): boolean {
    const pattern = /^\[.*\]$/;
    return pattern.test(value);
}

function isTuple(value: string): boolean {
    const pattern = /^\(.*\)$/;
    return pattern.test(value);
}

function isDict(value: string): boolean {
    const pattern = /^\{.*\}$/;
    return pattern.test(value);
}

function isRegexp(value: string): boolean {
    const pattern = /^[rR]/;
    return pattern.test(value) && isString(value.substr(1));
}

function isUnicode(value: string): boolean {
    const pattern = /^[uU]/;
    return pattern.test(value) && isString(value.substr(1));
}

function isBytes(value: string): boolean {
    const pattern = /^[bB]/;
    return pattern.test(value) && isString(value.substr(1));
}

function isFunction(value: string): boolean {
    const pattern = /^lambda /;
    return pattern.test(value);
}

export function inArray<type>(item: type, array: type[]) {
    return array.some((x) => item === x);
}
