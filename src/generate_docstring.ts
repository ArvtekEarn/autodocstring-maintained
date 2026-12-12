import * as vs from "vscode";
import { Options, Plan, planDocstring } from "./core";
import { getCustomTemplate, getTemplate } from "./docstring/get_template";
import { getDefaultIndentation } from "./parse";
import { extensionID } from "./constants";
import { logInfo } from "./logger";
import { UpdatePlan, planUpdate } from "./update_docstring";
import { resolveTemplatePath } from "./template_path";

export class AutoDocstring {
    private editor: vs.TextEditor;

    constructor(editor: vs.TextEditor) {
        this.editor = editor;
    }

    public async generateDocstring(): Promise<boolean> {
        if (this.editor == undefined) {
            throw new Error("Cannot process this document. It is either too large or is not yet supported.");
        }
        const position = this.editor.selection.active;
        logInfo(`Generating Docstring at line: ${position.line}`);
        const plan: Plan = planDocstring(this.editor.document.getText(), position.line, this.options());
        if (plan.ok === false) {
            void vs.window.showInformationMessage(plan.reason);
            return false;
        }
        const e = plan.edit;
        logInfo(`Docstring generated (${plan.kind}):\n${e.text}`);
        return this.editor.insertSnippet(
            new vs.SnippetString(e.text),
            new vs.Range(e.startLine, e.startChar, e.endLine, e.endChar),
        );
    }

    public async updateDocstring(): Promise<boolean> {
        if (this.editor == undefined) {
            return false;
        }
        const position = this.editor.selection.active;
        const plan: UpdatePlan = planUpdate(this.editor.document.getText(), position.line, this.options());
        if (plan.ok === false) {
            void vs.window.showInformationMessage(plan.reason);
            return false;
        }
        const e = plan.edit;
        const range = new vs.Range(e.startLine, e.startChar, e.endLine, e.endChar);
        if (plan.created) {
            return this.editor.insertSnippet(new vs.SnippetString(e.text), range);
        }
        return this.editor.edit((b) => b.replace(range, e.text));
    }

    private options(): Options {
        const config = vs.workspace.getConfiguration(extensionID, this.editor.document.uri);
        return {
            template: this.getTemplate(config),
            quoteStyle: config.get("quoteStyle", '"""').toString(),
            startOnNewLine: config.get("startOnNewLine") === true,
            includeExtendedSummary: config.get("includeExtendedSummary") === true,
            includeName: config.get("includeName") === true,
            guessTypes: config.get("guessTypes") === true,
            omitHintedTypes: config.get("omitHintedTypes") === true,
            blankLineAfterLastSection: config.get("blankLineAfterLastSection") === true,
            defaultIndentation: getDefaultIndentation(
                this.editor.options.insertSpaces as boolean,
                this.editor.options.tabSize as number,
            ),
        };
    }

    private getTemplate(config: vs.WorkspaceConfiguration): string {
        const customTemplatePath = (config.get("customTemplatePath") ?? "").toString();

        if (customTemplatePath === "") {
            return getTemplate((config.get("docstringFormat") ?? "google").toString());
        }

        const folder = vs.workspace.getWorkspaceFolder(this.editor.document.uri) ?? vs.workspace.workspaceFolders?.[0];
        const resolved = resolveTemplatePath(customTemplatePath, folder?.uri.fsPath);
        try {
            return getCustomTemplate(resolved);
        } catch {
            void vs.window.showWarningMessage(
                `autoDocstring: custom template not found at ${resolved}; using the ${config.get("docstringFormat")} format.`,
            );
            return getTemplate((config.get("docstringFormat") ?? "google").toString());
        }
    }
}
