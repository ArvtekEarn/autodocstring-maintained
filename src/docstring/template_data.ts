/* eslint-disable @typescript-eslint/restrict-plus-operands */
/* eslint-disable @typescript-eslint/ban-ts-comment */
import {
    Argument,
    Decorator,
    DocstringParts,
    Exception,
    KeywordArgument,
    Returns,
    Yields,
} from "../docstring_parts";

export class TemplateData {
    public name: string;
    public decorators: Decorator[];
    public args: Argument[];
    public kwargs: KeywordArgument[];
    public exceptions: Exception[];
    public returns: Returns;
    public yields: Yields;

    private includeName: boolean;
    private includeExtendedSummary: boolean;

    constructor(
        docstringParts: DocstringParts,
        guessTypes: boolean,
        includeName: boolean,
        includeExtendedSummary: boolean,
        omitHintedTypes = false,
    ) {
        this.name = docstringParts.name;
        this.decorators = docstringParts.decorators;
        this.args = docstringParts.args;
        this.kwargs = docstringParts.kwargs;
        this.exceptions = docstringParts.exceptions;
        this.returns = docstringParts.returns;
        this.yields = docstringParts.yields;

        this.includeName = includeName;
        this.includeExtendedSummary = includeExtendedSummary;

        if (!guessTypes) {
            this.removeTypes();
        }

        this.escapeForSnippet();
        this.addDefaultTypePlaceholders("_type_");
        this.markOmittedTypes(omitHintedTypes);
    }

    public placeholder() {
        return (text: string, render: (_: string) => string): string => {
            return "${@@@:" + render(text) + "}";
        };
    }

    public summaryPlaceholder(): string {
        if (this.includeName) {
            return this.name + " ${@@@:_summary_}";
        }

        return "${@@@:_summary_}";
    }

    public extendedSummaryPlaceholder(): string {
        if (this.includeExtendedSummary) {
            return "${@@@:_extended_summary_}";
        }

        return "";
    }

    public typePlaceholder(): string {
        // Need to ignore rules because this.type only works in
        // the context of mustache applying a template
        // @ts-ignore
        return "${@@@:" + this.type + "}";
    }

    public descriptionPlaceholder(): string {
        return "${@@@:_description_}";
    }

    public argsExist(): boolean {
        return this.args.length > 0;
    }

    public kwargsExist(): boolean {
        return this.kwargs.length > 0;
    }

    public parametersExist(): boolean {
        return this.args.length > 0 || this.kwargs.length > 0;
    }

    public exceptionsExist(): boolean {
        return this.exceptions.length > 0;
    }

    public returnsExist(): boolean {
        return this.returns !== undefined;
    }

    /**
     * Maintained fork (#62): the return values to list, one entry per element of a tuple return
     * (with `var` when the variable names are known), else the single return. Used by the NumPy templates.
     */
    public returnValues(): Array<{ var?: string; type: string; omitType?: boolean }> {
        if (this.returns == undefined) {
            return [];
        }
        return this.returns.elements ?? [this.returns];
    }

    public yieldsExist(): boolean {
        return this.yields != undefined;
    }

    /**
     * Maintained fork (#121): with omitHintedTypes, types already given as type hints are not
     * repeated in the docstring. Templates test `omitType` on each argument / return / yield.
     */
    private markOmittedTypes(omitHintedTypes: boolean): void {
        const items: Array<{ hinted?: boolean; omitType?: boolean }> = [...this.args, ...this.kwargs];
        if (this.returns != undefined) {
            items.push(this.returns);
            for (const element of this.returns.elements ?? []) {
                element.hinted = this.returns.hinted;
                items.push(element);
            }
        }
        if (this.yields != undefined) {
            items.push(this.yields);
        }
        for (const item of items) {
            item.omitType = omitHintedTypes && item.hinted === true;
        }
    }

    /** `$`, `}` and `\` in names, types and defaults would break the snippet (e.g. a default of "${HOME}"). */
    private escapeForSnippet(): void {
        const esc = (s: string) => (s == undefined ? s : s.replace(/[\\$}]/g, "\\$&"));
        for (const arg of this.args) {
            arg.type = esc(arg.type);
        }
        for (const kwarg of this.kwargs) {
            kwarg.type = esc(kwarg.type);
            kwarg.default = esc(kwarg.default);
        }
        for (const exception of this.exceptions) {
            exception.type = esc(exception.type);
        }
        if (this.returns != undefined) {
            this.returns = {
                ...this.returns,
                type: esc(this.returns.type),
                elements: this.returns.elements?.map((e) => ({ ...e, type: esc(e.type) })),
            };
        }
        if (this.yields != undefined) {
            this.yields = { ...this.yields, type: esc(this.yields.type) };
        }
    }

    private removeTypes(): void {
        for (const arg of this.args) {
            arg.type = undefined;
        }

        for (const kwarg of this.kwargs) {
            kwarg.type = undefined;
        }

        if (this.yieldsExist()) {
            this.yields.type = undefined;
        }

        if (this.returnsExist()) {
            this.returns.type = undefined;
            for (const element of this.returns.elements ?? []) {
                element.type = undefined;
            }
        }
    }

    private addDefaultTypePlaceholders(placeholder: string): void {
        for (const arg of this.args) {
            if (arg.type === undefined) {
                arg.type = placeholder;
            }
        }

        for (const kwarg of this.kwargs) {
            if (kwarg.type === undefined) {
                kwarg.type = placeholder;
            }
        }

        const returns = this.returns;
        if (returns !== undefined && returns.type === undefined) {
            returns.type = placeholder;
        }
        for (const element of returns?.elements ?? []) {
            if (element.type === undefined) {
                element.type = placeholder;
            }
        }

        const yields = this.yields;
        if (yields != undefined && yields.type == undefined) {
            yields.type = placeholder;
        }
    }
}
