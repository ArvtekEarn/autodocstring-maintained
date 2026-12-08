const assert = require("assert");
const vscode = require("vscode");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(content) {
    const doc = await vscode.workspace.openTextDocument({ language: "python", content });
    const ed = await vscode.window.showTextDocument(doc);
    await ed.edit((b) => b.setEndOfLine(vscode.EndOfLine.LF));
    ed.options = { insertSpaces: true, tabSize: 4 };
    return { doc, ed };
}

async function close() {
    await vscode.commands.executeCommand("workbench.action.revertAndCloseActiveEditor");
}

async function waitFor(doc, text) {
    for (let i = 0; i < 50 && !doc.getText().includes(text); i++) {
        await sleep(100);
    }
}

exports.run = async function () {
    const ext = vscode.extensions.getExtension("arvtekearn.autodocstring-maintained");
    assert.ok(ext, "extension not found");
    await vscode.workspace.getConfiguration("autoDocstring").update("docstringFormat", "google", vscode.ConfigurationTarget.Global);
    const results = [];
    const check = async (name, fn) => {
        try {
            await fn();
            results.push("PASS " + name);
        } catch (e) {
            results.push("FAIL " + name + ": " + e.message);
        }
        await close();
    };

    await check("typing \"\"\" + Enter under a class documents __init__", async () => {
        const { doc, ed } = await open("class Motor(Base):\n\n    def __init__(self, port: str, speed=9600):\n        self.port = port\n");
        await ext.activate();
        ed.selection = new vscode.Selection(1, 0, 1, 0);
        await vscode.commands.executeCommand("type", { text: '"""' });
        await sleep(300);
        await vscode.commands.executeCommand("editor.action.triggerSuggest");
        await sleep(800);
        await vscode.commands.executeCommand("acceptSelectedSuggestion");
        await waitFor(doc, "_summary_");
        await sleep(300);
        assert.strictEqual(
            doc.getText(),
            'class Motor(Base):\n    """_summary_\n\n    Args:\n        port (str): _description_\n        speed (int, optional): _description_. Defaults to 9600.\n    """\n    def __init__(self, port: str, speed=9600):\n        self.port = port\n',
        );
    });

    await check("Generate Docstring command with a SQL string in the body (#311)", async () => {
        const { doc, ed } = await open('def get(name: str) -> str:\n\n    query = """\n        SELECT 1\n    """\n    return query\n');
        ed.selection = new vscode.Selection(1, 0, 1, 0);
        await vscode.commands.executeCommand("autoDocstringMaintained.generateDocstring");
        await waitFor(doc, "_summary_");
        assert.ok(doc.getText().startsWith('def get(name: str) -> str:\n    """_summary_\n\n    Args:\n        name (str): _description_\n\n    Returns:\n        str: _description_\n    """\n    query = """'), doc.getText());
    });

    await check("module docstring is not indented (#152)", async () => {
        const { doc, ed } = await open("#!/usr/bin/env python3\n\nimport os\n");
        ed.selection = new vscode.Selection(1, 0, 1, 0);
        await vscode.commands.executeCommand("autoDocstringMaintained.generateDocstring");
        await waitFor(doc, "_summary_");
        assert.strictEqual(doc.getText(), '#!/usr/bin/env python3\n"""_summary_\n"""\nimport os\n');
    });

    await check("Update Docstring keeps descriptions", async () => {
        const { doc, ed } = await open('def changed(a: int, b: str) -> int:\n    """Add things.\n\n    Args:\n        a (int): The first value.\n        old (str): Removed.\n    """\n    return a\n');
        ed.selection = new vscode.Selection(0, 0, 0, 0);
        await vscode.commands.executeCommand("autoDocstringMaintained.updateDocstring");
        await waitFor(doc, "b (str)");
        assert.strictEqual(
            doc.getText(),
            'def changed(a: int, b: str) -> int:\n    """Add things.\n\n    Args:\n        a (int): The first value.\n        b (str): _description_\n\n    Returns:\n        int: _description_\n    """\n    return a\n',
        );
    });

    console.log(results.join("\n"));
    if (results.some((r) => r.startsWith("FAIL"))) {
        throw new Error(results.join("\n"));
    }
};
