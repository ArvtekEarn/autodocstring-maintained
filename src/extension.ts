import * as vs from "vscode";
import { AutoDocstring, updateOnSaveEdits } from "./generate_docstring";
import { docstringIsClosed, validDocstringPrefix } from "./parse";
import { parse } from "./parse";
import {
    extensionRoot,
    generateDocstringCommand,
    extensionID,
    legacyGenerateDocstringCommand,
    originalExtensionId,
    proInterestCommand,
    proInterestUrl,
    updateDocstringCommand,
} from "./constants";
import { getStackTrace } from "./telemetry";
import { logInfo, logError } from "./logger";

function run(fn: (a: AutoDocstring) => Thenable<boolean>): Thenable<boolean> | undefined {
    const autoDocstring = new AutoDocstring(vs.window.activeTextEditor);
    try {
        return fn(autoDocstring);
    } catch (error) {
        const errorString = JSON.stringify(error);
        let stackTrace = "";
        if (error instanceof Error) {
            stackTrace = "\n\t" + getStackTrace(error);
        }
        logError(errorString + stackTrace);
        return undefined;
    }
}

export function activate(context: vs.ExtensionContext): void {
    extensionRoot.path = context.extensionPath;

    const generate = () => run((a) => a.generateDocstring());
    context.subscriptions.push(
        vs.commands.registerCommand(generateDocstringCommand, generate),
        vs.commands.registerCommand(updateDocstringCommand, () => run((a) => a.updateDocstring())),
        // Only opens the page in the browser, and only when the user runs the command.
        vs.commands.registerCommand(proInterestCommand, () => vs.env.openExternal(vs.Uri.parse(proInterestUrl))),
    );
    // Keep keybindings made for the original command id working, unless the original is installed.
    if (vs.extensions.getExtension(originalExtensionId) == undefined) {
        try {
            context.subscriptions.push(vs.commands.registerCommand(legacyGenerateDocstringCommand, generate));
        } catch {
            // already registered by another extension
        }
    }

    ["python", "starlark"].map((language) => {
        context.subscriptions.push(
            vs.languages.registerCompletionItemProvider(
                language,
                {
                    provideCompletionItems: (document: vs.TextDocument, position: vs.Position) => {
                        if (validEnterActivation(document, position)) {
                            return [new AutoDocstringCompletionItem(document, position)];
                        }
                    },
                },
                '"',
                "'",
                "#",
            ),
        );
    });

    // #179: optional update of the file's existing docstrings on save (off by default).
    context.subscriptions.push(
        vs.workspace.onWillSaveTextDocument((event) => {
            if (event.document.languageId !== "python") {
                return;
            }
            try {
                const edits = updateOnSaveEdits(event.document);
                if (edits.length > 0) {
                    event.waitUntil(Promise.resolve(edits));
                }
            } catch (error) {
                logError("updateDocstringsOnSave: " + JSON.stringify(error));
            }
        }),
    );

    void warnIfOriginalEnabled(context);
    logInfo("autoDocstring (Maintained) was activated");
}

export function deactivate() {
    return;
}

/** Both extensions would offer "Generate Docstring" after """: suggest disabling the original once. */
async function warnIfOriginalEnabled(context: vs.ExtensionContext): Promise<void> {
    const key = "originalWarningShown";
    if (vs.extensions.getExtension(originalExtensionId) == undefined || context.globalState.get(key)) {
        return;
    }
    await context.globalState.update(key, true);
    const open = "Show it";
    const choice = await vs.window.showInformationMessage(
        "autoDocstring (Maintained) uses the same settings as the original autoDocstring, which is also enabled. Disable the original to avoid two docstring suggestions.",
        open,
    );
    if (choice === open) {
        await vs.commands.executeCommand("workbench.extensions.search", `@installed ${originalExtensionId}`);
    }
}

/**
 * Checks that the preceding characters of the position is a valid docstring prefix,
 * that the prefix is not part of an already closed docstring, and (maintained fork) that the
 * line is under a def/class or at the top of the module (#317), and that
 * `autoDocstring.generateDocstringOnEnter` is on (#316).
 */
function validEnterActivation(document: vs.TextDocument, position: vs.Position): boolean {
    const config = vs.workspace.getConfiguration(extensionID, document.uri);
    if (config.get("generateDocstringOnEnter") === false) {
        return false;
    }
    const docString = document.getText();
    const quoteStyle = getQuoteStyle(document);

    return (
        validDocstringPrefix(docString, position.line, position.character, quoteStyle) &&
        !docstringIsClosed(docString, position.line, position.character, quoteStyle) &&
        parse(docString, position.line).kind !== "none"
    );
}

/**
 * Completion item to trigger generate docstring command on docstring prefix
 */
class AutoDocstringCompletionItem extends vs.CompletionItem {
    constructor(document: vs.TextDocument, position: vs.Position) {
        super("Generate Docstring", vs.CompletionItemKind.Snippet);
        this.insertText = "";
        this.filterText = getQuoteStyle(document);
        this.sortText = "\0";

        this.range = new vs.Range(new vs.Position(position.line, 0), position);

        this.command = {
            command: generateDocstringCommand,
            title: "Generate Docstring",
        };
    }
}

function getQuoteStyle(document: vs.TextDocument): string {
    return (vs.workspace.getConfiguration(extensionID, document.uri).get("quoteStyle") ?? '"""').toString();
}
