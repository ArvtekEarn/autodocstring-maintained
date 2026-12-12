import dedent from "ts-dedent";

export type DefinitionKind = "function" | "class" | "module" | "none";

export interface DocstringParts {
    /** What the docstring documents; "none" when the cursor is not under a def/class nor at module top. */
    kind?: DefinitionKind;
    name: string;
    decorators: Decorator[];
    args: Argument[];
    kwargs: KeywordArgument[];
    exceptions: Exception[];
    returns: Returns;
    yields: Yields;
}

export interface Decorator {
    name: string;
}

export interface Argument {
    /** The type comes from a type hint in the signature. */
    hinted?: boolean;
    /** Set by TemplateData: leave the type out of the docstring. */
    omitType?: boolean;
    var: string;
    type: string;
}

export interface KeywordArgument {
    /** The type comes from a type hint in the signature. */
    hinted?: boolean;
    /** Set by TemplateData: leave the type out of the docstring. */
    omitType?: boolean;
    default: string;
    var: string;
    type: string;
}

export interface Exception {
    type: string;
}

export interface Returns {
    /** The type comes from a type hint in the signature. */
    hinted?: boolean;
    /** Set by TemplateData: leave the type out of the docstring. */
    omitType?: boolean;
    type: string;
    /**
     * Maintained fork (#62): the values of a tuple return, one per element, from a `Tuple[...]` hint
     * and/or a `return a, b` statement. Undefined for a single return value.
     */
    elements?: ReturnElement[];
}

export interface ReturnElement {
    /** Name of the returned variable (`return a, b`), if known. */
    var?: string;
    type: string;
    hinted?: boolean;
    omitType?: boolean;
}

export interface Yields {
    /** The type comes from a type hint in the signature. */
    hinted?: boolean;
    /** Set by TemplateData: leave the type out of the docstring. */
    omitType?: boolean;
    type: string;
}

export function docstringPartsToString(docstringParts: DocstringParts): string {
    const decoratorsText = docstringParts.decorators.length
        ? docstringParts.decorators.map((decorator) => `${decorator.name}`).join("\n")
        : "N/A";
    const argsText = docstringParts.args.length
        ? docstringParts.args.map((argument) => `${argument.var} ${argument.type}`).join("\n")
        : "N/A";
    const kwargsText = docstringParts.kwargs.length
        ? docstringParts.kwargs.map((arg) => `${arg.var} ${arg.type} ${arg.default}`).join("\n")
        : "N/A";
    const exceptionsText = docstringParts.exceptions.length
        ? docstringParts.exceptions.map((exception) => `${exception.type}`).join("\n")
        : "N/A";
    const returnsText = `${docstringParts.returns?.type ?? "N/A"}`;
    const yieldsText = `${docstringParts.yields?.type ?? "N/A"}`;

    return dedent`
    Docstring parts:
        Name:
            ${docstringParts.name}
        Decorators:
            ${decoratorsText}
        Args:
            ${argsText}
        Kwargs:
            ${kwargsText}
        Exceptions:
            ${exceptionsText}
        Returns:
            ${returnsText}
        Yields:
            ${yieldsText}
    `;
}
