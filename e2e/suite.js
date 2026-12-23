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
            // GitHub annotation (readable without log access)
            console.log("::error::FAIL " + name + ": " + JSON.stringify(e.message).slice(0, 900));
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

    await check("the planned Pro command is registered", async () => {
        const commands = await vscode.commands.getCommands(true);
        assert.ok(commands.includes("autoDocstringMaintained.proInterest"));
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

    await check("Generate Docstring in a Jupyter notebook cell (#180)", async () => {
        const data = new vscode.NotebookData([
            new vscode.NotebookCellData(vscode.NotebookCellKind.Code, "def area(w: float, h: float = 1.0) -> float:\n\n    return w * h\n", "python"),
        ]);
        const nb = await vscode.workspace.openNotebookDocument("jupyter-notebook", data);
        const nbEd = await vscode.window.showNotebookDocument(nb);
        const cell = nb.cellAt(0).document;
        nbEd.selections = [new vscode.NotebookRange(0, 1)];
        await vscode.commands.executeCommand("notebook.cell.edit"); // focus the cell's editor, as a click does
        for (let i = 0; i < 50 && vscode.window.activeTextEditor?.document.uri.toString() !== cell.uri.toString(); i++) {
            await sleep(100);
        }
        const ed = vscode.window.activeTextEditor;
        assert.ok(ed && ed.document.uri.toString() === cell.uri.toString(), "cell editor not active: " + (ed && ed.document.uri.toString()));
        ed.selection = new vscode.Selection(1, 0, 1, 0);
        await vscode.commands.executeCommand("autoDocstringMaintained.generateDocstring");
        await waitFor(cell, "_summary_");
        assert.strictEqual(
            cell.getText(),
            'def area(w: float, h: float = 1.0) -> float:\n    """_summary_\n\n    Args:\n        w (float): _description_\n        h (float, optional): _description_. Defaults to 1.0.\n\n    Returns:\n        float: _description_\n    """\n    return w * h\n',
        );
    });

    await check("updateDocstringsOnSave updates docstrings when the file is saved (#179)", async () => {
        const fs = require("fs");
        const os = require("os");
        const path = require("path");
        const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ads-")), "m.py");
        fs.writeFileSync(file, 'def f(a, b: int = 2):\n    """Do f.\n\n    Args:\n        a: The a.\n    """\n    return a\n\n\ndef g(x):\n    """Summary only."""\n    return x\n');
        await vscode.workspace.getConfiguration("autoDocstring").update("updateDocstringsOnSave", true, vscode.ConfigurationTarget.Global);
        try {
            const doc = await vscode.workspace.openTextDocument(file);
            const ed = await vscode.window.showTextDocument(doc);
            ed.options = { insertSpaces: true, tabSize: 4 };
            await ed.edit((b) => b.insert(new vscode.Position(6, 12), " + 0"));
            await doc.save();
            assert.strictEqual(
                fs.readFileSync(file, "utf8"),
                'def f(a, b: int = 2):\n    """Do f.\n\n    Args:\n        a: The a.\n        b (int, optional): _description_. Defaults to 2.\n\n    Returns:\n        _type_: _description_\n    """\n    return a + 0\n\n\ndef g(x):\n    """Summary only."""\n    return x\n',
            );
        } finally {
            await vscode.workspace.getConfiguration("autoDocstring").update("updateDocstringsOnSave", undefined, vscode.ConfigurationTarget.Global);
        }
    });

    console.log(results.join("\n"));
    if (results.some((r) => r.startsWith("FAIL"))) {
        throw new Error(results.join("\n"));
    }
};
