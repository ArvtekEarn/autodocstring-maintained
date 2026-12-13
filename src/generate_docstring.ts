import * as vs from "vscode";
import { Options, Plan, planDocstring } from "./core";
import { getCustomTemplate, getTemplate } from "./docstring/get_template";
import { getDefaultIndentation } from "./parse";
import { extensionID } from "./constants";
import { logInfo } from "./logger";
import { UpdatePlan, planUpdate, planUpdateAll } from "./update_docstring";
import { Edit } from "./core";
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
        return documentOptions(this.editor.document, this.editor.options);
    }
}

/** #179: edits for `autoDocstring.updateDocstringsOnSave` (empty when the setting is off). */
export function updateOnSaveEdits(document: vs.TextDocument): vs.TextEdit[] {
    const config = vs.workspace.getConfiguration(extensionID, document.uri);
    if (config.get("updateDocstringsOnSave") !== true) {
        return [];
    }
    const editor = vs.window.visibleTextEditors.find((e) => e.document === document);
    const edits: Edit[] = planUpdateAll(document.getText(), documentOptions(document, editor?.options));
    if (edits.length > 0) {
        logInfo(`Updating ${edits.length} docstring(s) on save`);
    }
    return edits.map((e) => vs.TextEdit.replace(new vs.Range(e.startLine, e.startChar, e.endLine, e.endChar), e.text));
}

function documentOptions(document: vs.TextDocument, editorOptions?: vs.TextEditorOptions): Options {
    const config = vs.workspace.getConfiguration(extensionID, document.uri);
    const editorConfig = vs.workspace.getConfiguration("editor", document.uri);
    const insertSpaces = (editorOptions?.insertSpaces ?? editorConfig.get("insertSpaces", true)) as boolean;
    const tabSize = (editorOptions?.tabSize ?? editorConfig.get("tabSize", 4)) as number;
    return {
        template: templateFor(config, document),
        quoteStyle: config.get("quoteStyle", '"""').toString(),
        startOnNewLine: config.get("startOnNewLine") === true,
        includeExtendedSummary: config.get("includeExtendedSummary") === true,
        includeName: config.get("includeName") === true,
        guessTypes: config.get("guessTypes") === true,
        omitHintedTypes: config.get("omitHintedTypes") === true,
        blankLineAfterLastSection: config.get("blankLineAfterLastSection") === true,
        defaultIndentation: getDefaultIndentation(insertSpaces, typeof tabSize === "number" ? tabSize : 4),
    };
}

function templateFor(config: vs.WorkspaceConfiguration, document: vs.TextDocument): string {
    const customTemplatePath = (config.get("customTemplatePath") ?? "").toString();

    if (customTemplatePath === "") {
        return getTemplate((config.get("docstringFormat") ?? "google").toString());
    }

    const folder = vs.workspace.getWorkspaceFolder(document.uri) ?? vs.workspace.workspaceFolders?.[0];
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
