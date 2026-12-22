// Tests for the maintained fork (1.0.0): the upstream VS Code integration fixtures run through the
// editor-independent pipeline, plus one test per fixed issue.
import chai = require("chai");
import "mocha";
import * as fs from "fs";
import * as path from "path";
import { Options, applyEdit, planDocstring, snippetToText } from "../core";
import { getTemplate } from "../docstring/get_template";
import { planUpdate, mergeDocstring, planUpdateAll } from "../update_docstring";
import { docstringIsClosed } from "../parse";
import { withoutOptional } from "../docstring/template_data";
import { resolveTemplatePath } from "../template_path";

chai.config.truncateThreshold = 0;
const expect = chai.expect;

function opts(format: string, extra: Partial<Options> = {}): Options {
    return {
        template: getTemplate(format),
        quoteStyle: '"""',
        startOnNewLine: false,
        includeExtendedSummary: false,
        includeName: false,
        guessTypes: true,
        omitHintedTypes: false,
        defaultIndentation: "    ",
        ...extra,
    };
}

/** Generates at `line` and returns the document as the user sees it with placeholders accepted. */
function gen(doc: string, line: number, o: Options): string {
    const plan = planDocstring(doc, line, o);
    if (plan.ok === false) {
        throw new Error(plan.reason);
    }
    return applyEdit(doc, { ...plan.edit, text: snippetToText(plan.edit.text) });
}

function update(doc: string, line: number, o: Options): string {
    const plan = planUpdate(doc, line, o);
    if (plan.ok === false) {
        throw new Error(plan.reason);
    }
    return applyEdit(doc, { ...plan.edit, text: snippetToText(plan.edit.text) });
}

describe("upstream integration fixtures (sphinx), without VS Code", () => {
    const dir = path.resolve(__dirname, "fixtures");
    const cases: Array<[string, string, number, string]> = [
        ["file_1.py", "file_1_output.py", 2, "    "],
        ["file_2.py", "file_2_output.py", 8, "    "],
        ["file_3.py", "file_3_output.py", 2, "    "],
        ["file_4.py", "file_4_output.py", 6, "    "],
        ["file_5.py", "file_5_output.py", 8, "    "],
        ["file_6.py", "file_6_output.py", 4, "\t"],
        ["file_7.py", "file_7_output.py", 8, "    "],
        ["file_starlark.sky", "file_starlark_output.sky", 2, "    "],
        ["file_bazel.bzl", "file_bazel_output.bzl", 2, "    "],
    ];
    for (const [input, output, line, indent] of cases) {
        it(`${input} line ${line}`, () => {
            const doc = fs.readFileSync(path.join(dir, input), "utf8");
            const expected = fs.readFileSync(path.join(dir, output), "utf8");
            expect(gen(doc, line, opts("sphinx", { defaultIndentation: indent }))).to.equal(expected);
        });
    }
});

describe("class docstrings (#27, #246, #170)", () => {
    it("documents __init__ parameters, not base classes, and no Returns", () => {
        const doc = [
            "class Motor(Base):",
            "",
            "    def __init__(self, port: str, speed=9600):",
            "        if not port:",
            "            raise ValueError('port')",
            "        self.port = port",
            "",
            "    def run(self):",
            "        return 1",
            "",
        ].join("\n");
        expect(gen(doc, 1, opts("google"))).to.equal(
            [
                "class Motor(Base):",
                '    """_summary_',
                "",
                "    Args:",
                "        port (str): _description_",
                "        speed (int, optional): _description_. Defaults to 9600.",
                "",
                "    Raises:",
                "        ValueError: _description_",
                '    """',
                "    def __init__(self, port: str, speed=9600):",
            ].join("\n") + doc.slice(doc.indexOf("\n        if")),
        );
    });

    it("documents dataclass fields (numpy), skipping ClassVar and private fields", () => {
        const doc = [
            "@dataclass",
            "class MyClass:",
            "",
            "    para_a: int = 1",
            "    para_b: str = None",
            "    para_c: Tuple[int, str] = (1, 'a')",
            "    name: str",
            "    count: ClassVar[int] = 0",
            "    _cache: dict = field(default_factory=dict)",
            "",
        ].join("\n");
        const out = gen(doc, 2, opts("numpy"));
        expect(out).to.contain(
            [
                '    """_summary_',
                "",
                "    Parameters",
                "    ----------",
                "    name : str",
                "        _description_",
                "    para_a : int, optional",
                "        _description_, by default 1",
                "    para_b : str, optional",
                "        _description_, by default None",
                "    para_c : Tuple[int, str], optional",
                "        _description_, by default (1, 'a')",
                '    """',
            ].join("\n"),
        );
        const docstring = out.split('"""')[1];
        expect(docstring).not.to.contain("count");
        expect(docstring).not.to.contain("_cache");
    });

    it("works for a class without parentheses or fields", () => {
        const doc = "class Empty:\n\n    pass\n";
        expect(gen(doc, 1, opts("google"))).to.equal('class Empty:\n    """_summary_\n    """\n    pass\n');
    });
});

describe("module docstrings and placement (#152, #317, #315)", () => {
    it("generates an unindented module docstring at the top of a file, after comments", () => {
        const doc = "#!/usr/bin/env python3\n# -*- coding: utf-8 -*-\n\nimport os\n";
        expect(gen(doc, 2, opts("google"))).to.equal(
            '#!/usr/bin/env python3\n# -*- coding: utf-8 -*-\n"""_summary_\n"""\nimport os\n',
        );
    });

    it("refuses to insert between two statements (#317)", () => {
        const doc = "x = 1\n\n\ndef lonely(a):\n    pass\n";
        const plan = planDocstring(doc, 1, opts("google"));
        expect(plan.ok).to.equal(false);
    });

    it("uses the body's indentation, not the guessed tab size (#315)", () => {
        const doc = "def f(a,\n      b: int = 2,\n      c=None) -> str:\n    \n    return 'x'\n";
        const out = gen(doc, 3, opts("google", { defaultIndentation: "  " }));
        expect(out).to.equal(
            [
                "def f(a,",
                "      b: int = 2,",
                "      c=None) -> str:",
                '    """_summary_',
                "",
                "    Args:",
                "        a (_type_): _description_",
                "        b (int, optional): _description_. Defaults to 2.",
                "        c (_type_, optional): _description_. Defaults to None.",
                "",
                "    Returns:",
                "        str: _description_",
                '    """',
                "    return 'x'",
                "",
            ].join("\n"),
        );
    });

    it("inserts below the header when the cursor is on the def line", () => {
        const doc = "def add(a: int, b: int) -> int:\n    return a + b\n";
        expect(gen(doc, 0, opts("google-notypes"))).to.equal(
            'def add(a: int, b: int) -> int:\n    """_summary_\n\n    Args:\n        a: _description_\n        b: _description_\n\n    Returns:\n        _description_\n    """\n    return a + b\n',
        );
    });

    it("works at the end of a file without a trailing newline", () => {
        expect(gen("def f(a):", 0, opts("google"))).to.equal(
            'def f(a):\n    """_summary_\n\n    Args:\n        a (_type_): _description_\n    """',
        );
    });
});

describe("parser fixes", () => {
    it("handles nested forward references in the return type (#248)", () => {
        const doc = 'def test_func(value: "str") -> Iterable["str"]:\n\n    pass\n';
        const out = gen(doc, 1, opts("google"));
        expect(out).to.contain("value (str): _description_");
        expect(out).to.contain('Iterable["str"]: _description_');
    });

    it("handles multi-line Literal annotations (#287)", () => {
        const doc = [
            "def add(",
            "    self,",
            "    component_type: Literal[",
            '        "variables", "constraints"',
            "    ],",
            "    break_early: bool = True,",
            ") -> Optional[int]:",
            "",
            "    pass",
        ].join("\n");
        const out = gen(doc, 7, opts("google"));
        expect(out).to.contain('component_type (Literal["variables", "constraints"]): _description_');
        expect(out).to.contain("break_early (bool, optional): _description_. Defaults to True.");
        expect(out).to.contain("Optional[int]: _description_");
    });

    it("is not confused by 'class' or 'def' inside a default string (#190)", () => {
        const doc = 'def f(a, kind="class ", b=2):\n\n    pass\n';
        const out = gen(doc, 1, opts("google"));
        expect(out).to.contain("a (_type_): _description_");
        expect(out).to.contain('kind (str, optional): _description_. Defaults to "class ".');
        expect(out).to.contain("b (int, optional): _description_. Defaults to 2.");
    });

    it("supports non-ASCII parameter names (#233, #183)", () => {
        const out = gen("def f(größe, 名前=1):\n\n    pass\n", 1, opts("google"));
        expect(out).to.contain("größe (_type_): _description_");
        expect(out).to.contain("名前 (int, optional): _description_. Defaults to 1.");
    });

    it("skips the / and * markers of positional-only and keyword-only arguments (#262)", () => {
        const out = gen("def f(a, /, b, *, c=1):\n\n    pass\n", 1, opts("google"));
        expect(out).to.contain("Args:\n        a (_type_): _description_\n        b (_type_): _description_\n        c (int, optional)");
    });

    it("reads types with '=' or ':' inside brackets and strings", () => {
        const out = gen('def f(x: Literal["a=b"], d: dict = {1: 2}):\n\n    pass\n', 1, opts("google"));
        expect(out).to.contain('x (Literal["a=b"]): _description_');
        expect(out).to.contain("d (dict, optional): _description_. Defaults to {1: 2}.");
    });

    it("escapes $ and } from defaults so the snippet stays valid", () => {
        const plan = planDocstring('def f(p="${HOME}"):\n\n    pass\n', 1, opts("google"));
        expect(plan.ok).to.equal(true);
        if (plan.ok) {
            expect(plan.edit.text).to.contain('Defaults to "\\${HOME\\}".');
            expect(snippetToText(plan.edit.text)).to.contain('Defaults to "${HOME}".');
        }
    });

    it("puts Returns before Raises in Google style (#244)", () => {
        const out = gen("def f(a) -> int:\n\n    raise ValueError()\n", 1, opts("google"));
        expect(out.indexOf("Returns:")).to.be.lessThan(out.indexOf("Raises:"));
    });
});

describe("omitHintedTypes (#121)", () => {
    const doc = "def f(param1: int, param2, flag: bool = False) -> bool:\n\n    pass\n";
    it("google", () => {
        expect(gen(doc, 1, opts("google", { omitHintedTypes: true }))).to.contain(
            "Args:\n        param1: _description_\n        param2 (_type_): _description_\n        flag (optional): _description_. Defaults to False.\n\n    Returns:\n        _description_",
        );
    });
    it("numpy", () => {
        expect(gen(doc, 1, opts("numpy", { omitHintedTypes: true }))).to.contain(
            "param1\n        _description_\n    param2 : _type_\n        _description_\n    flag : optional\n        _description_, by default False\n\n    Returns\n    -------\n        _description_",
        );
    });
    it("sphinx", () => {
        const out = gen(doc, 1, opts("sphinx", { omitHintedTypes: true }));
        expect(out).to.contain(":param param1: _description_\n    :param param2: _description_\n    :type param2: _type_\n");
        expect(out).not.to.contain(":rtype:");
    });
    it("off by default", () => {
        expect(gen(doc, 1, opts("google"))).to.contain("param1 (int): _description_");
    });
});

describe("docstring opener detection with strings in the body (#311, #238)", () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { docstringIsClosed } = require("../parse");
    it("a triple-quoted SQL string below does not block generation", () => {
        const doc = 'def get(name: str) -> str:\n    """\n    query = """\n        SELECT 1\n    """\n    return query\n';
        expect(docstringIsClosed(doc, 1, 7, '"""')).to.equal(false);
    });
    it("a one-line triple-quoted string below does not block generation", () => {
        const doc = 'def get():\n    """\n    x = """abc"""\n';
        expect(docstringIsClosed(doc, 1, 7, '"""')).to.equal(false);
    });
    it("typing the opening quotes of an existing docstring is still detected", () => {
        const doc = 'def get():\n    """\n    Existing text.\n    """\n    return 1\n';
        expect(docstringIsClosed(doc, 1, 7, '"""')).to.equal(true);
    });
});

describe("Update Docstring (#28, #255, #177)", () => {
    it("google: keeps summary and descriptions, adds new parameters, drops removed ones", () => {
        const doc = [
            "def changed(a: int, b: str, c=3) -> int:",
            '    """Add things.',
            "",
            "    More detail here.",
            "",
            "    Args:",
            "        a (int): The first value.",
            "            It is long.",
            "        old (str): Removed parameter.",
            "",
            "    Returns:",
            "        int: The sum.",
            "",
            "    Examples:",
            "        >>> changed(1, 'x')",
            '    """',
            "    return a",
            "",
        ].join("\n");
        expect(update(doc, 0, opts("google"))).to.equal(
            [
                "def changed(a: int, b: str, c=3) -> int:",
                '    """Add things.',
                "",
                "    More detail here.",
                "",
                "    Args:",
                "        a (int): The first value.",
                "            It is long.",
                "        b (str): _description_",
                "        c (int, optional): _description_. Defaults to 3.",
                "",
                "    Returns:",
                "        int: The sum.",
                "",
                "    Examples:",
                "        >>> changed(1, 'x')",
                '    """',
                "    return a",
                "",
            ].join("\n"),
        );
    });

    it("numpy: works with the cursor inside the docstring", () => {
        const doc = [
            "def f(x, y):",
            '    """Compute.',
            "",
            "    Parameters",
            "    ----------",
            "    x : float",
            "        The x value.",
            '    """',
            "    return x * y",
        ].join("\n");
        expect(update(doc, 5, opts("numpy"))).to.equal(
            [
                "def f(x, y):",
                '    """Compute.',
                "",
                "    Parameters",
                "    ----------",
                "    x : float",
                "        The x value.",
                "    y : _type_",
                "        _description_",
                "",
                "    Returns",
                "    -------",
                "    _type_",
                "        _description_",
                '    """',
                "    return x * y",
            ].join("\n"),
        );
    });

    it("sphinx: keeps :param:/:type: lines per name", () => {
        const doc = [
            "def f(a, b=1):",
            "    '''Do it.",
            "",
            "    :param a: Alpha.",
            "    :type a: int",
            "    :param z: Gone.",
            "    '''",
            "    pass",
        ].join("\n");
        expect(update(doc, 0, opts("sphinx", { quoteStyle: "'''" }))).to.equal(
            [
                "def f(a, b=1):",
                "    '''Do it.",
                "",
                "    :param a: Alpha.",
                "    :type a: int",
                "    :param b: _description_, defaults to 1",
                "    :type b: int, optional",
                "    '''",
                "    pass",
            ].join("\n"),
        );
    });

    it("creates the docstring when there is none", () => {
        const out = update("def f(a):\n    return a\n", 1, opts("google"));
        expect(out).to.equal('def f(a):\n    """_summary_\n\n    Args:\n        a (_type_): _description_\n\n    Returns:\n        _type_: _description_\n    """\n    return a\n');
    });

    it("keeps a one-line docstring as the summary", () => {
        const out = update('def f(a):\n    """Return a."""\n    return a\n', 0, opts("google"));
        expect(out).to.equal('def f(a):\n    """Return a.\n\n    Args:\n        a (_type_): _description_\n\n    Returns:\n        _type_: _description_\n    """\n    return a\n');
    });

    it("mergeDocstring keeps unknown sections", () => {
        const merged = mergeDocstring(["Sum.", "", "Note:", "    Careful.", ""], ["_summary_", "", "Args:", "    a: _description_", ""]);
        expect(merged).to.eql(["Sum.", "", "Args:", "    a: _description_", "", "Note:", "    Careful.", ""]);
    });
});

describe("customTemplatePath variables (#301)", () => {
    it("expands ~, ${workspaceFolder}, ${userHome}, ${env:NAME} and relative paths", () => {
        const env = { TPL: "/opt/tpl" };
        expect(resolveTemplatePath("${env:TPL}/g.mustache", "/ws", env, "/home/u")).to.equal("/opt/tpl/g.mustache");
        expect(resolveTemplatePath("~/t.mustache", "/ws", env, "/home/u")).to.equal(path.join("/home/u", "t.mustache"));
        expect(resolveTemplatePath("${workspaceFolder}/t.mustache", "/ws", env, "/home/u")).to.equal("/ws/t.mustache");
        expect(resolveTemplatePath("${userHome}/t.mustache", "/ws", env, "/home/u")).to.equal("/home/u/t.mustache");
        expect(resolveTemplatePath("t/x.mustache", "/ws", env, "/home/u")).to.equal(path.join("/ws", "t/x.mustache"));
    });
});

describe("1.1.0: NumPy multiple returns (#62)", () => {
    const docstringOf = (out: string) => out.split('"""')[1];

    it("lists each value of `return a, b` by name", () => {
        const doc = "def fun(a, b=1):\n\n    c = 1\n    d = 'hello'\n    return c, d\n";
        expect(docstringOf(gen(doc, 1, opts("numpy")))).to.contain(
            ["    Returns", "    -------", "    c : _type_", "        _description_", "    d : _type_", "        _description_"].join(
                "\n",
            ),
        );
    });

    it("splits a Tuple[...] hint and names the values from the return statement", () => {
        const doc = "def fun(a) -> Tuple[int, Dict[str, int]]:\n\n    return (n, table)\n";
        expect(docstringOf(gen(doc, 1, opts("numpy")))).to.contain(
            ["    n : int", "        _description_", "    table : Dict[str, int]", "        _description_"].join("\n"),
        );
    });

    it("splits a tuple[...] hint without names when the return is an expression", () => {
        const doc = "def fun(a) -> tuple[int, str]:\n\n    return a + 1, str(a)\n";
        expect(docstringOf(gen(doc, 1, opts("numpy")))).to.contain(
            ["    -------", "    int", "        _description_", "    str", "        _description_"].join("\n"),
        );
    });

    it("keeps one entry for Tuple[int, ...], a single value and other formats", () => {
        const variadic = "def fun(a) -> Tuple[int, ...]:\n\n    return a\n";
        expect(docstringOf(gen(variadic, 1, opts("numpy")))).to.contain("    -------\n    Tuple[int, ...]\n        _description_");
        const single = "def fun(a):\n\n    return a\n";
        expect(docstringOf(gen(single, 1, opts("numpy")))).to.contain("    -------\n    _type_\n        _description_");
        const google = "def fun(a):\n\n    return a, a\n";
        expect(docstringOf(gen(google, 1, opts("google")))).to.contain("    Returns:\n        _type_: _description_");
    });

    it("drops the names when two return statements disagree", () => {
        const doc = "def fun(a):\n\n    if a:\n        return x, y\n    return y, x\n";
        expect(docstringOf(gen(doc, 1, opts("numpy")))).to.contain("    -------\n    _type_\n        _description_");
    });

    it("respects omitHintedTypes and the notypes template", () => {
        const doc = "def fun(a) -> Tuple[int, str]:\n\n    return n, s\n";
        expect(docstringOf(gen(doc, 1, opts("numpy", { omitHintedTypes: true })))).to.contain(
            "    -------\n    n\n        _description_\n    s\n        _description_",
        );
        expect(docstringOf(gen(doc, 1, opts("numpy-notypes")))).to.contain(
            "    -------\n    n\n        _description_\n    s\n        _description_",
        );
    });
});

describe("1.1.0: blankLineAfterLastSection (#284, pydocstyle D413)", () => {
    it("adds a blank line before the closing quotes when there are sections", () => {
        const doc = "def fun(a):\n\n    return a\n";
        const out = gen(doc, 1, opts("numpy", { blankLineAfterLastSection: true }));
        expect(out).to.contain("    _type_\n        _description_\n\n    \"\"\"\n    return a");
    });

    it("is off by default and leaves a summary-only docstring alone", () => {
        const doc = "def fun():\n\n    pass\n";
        expect(gen(doc, 1, opts("google", { blankLineAfterLastSection: true }))).to.equal(
            'def fun():\n    """_summary_\n    """\n    pass\n',
        );
        const withArgs = "def fun(a):\n\n    return a\n";
        expect(gen(withArgs, 1, opts("google"))).to.contain('_description_\n    """');
    });
});

describe("1.1.0: module docstrings stay summary-only (#155)", () => {
    it("does not list exceptions raised by the functions of the module", () => {
        const doc = "import json\n\n\ndef validate():\n    raise ValueError('x')\n";
        const out = gen("\n" + doc, 0, opts("google"));
        expect(out.split('"""')[1]).not.to.contain("Raises");
    });
});

describe("1.1.0: Update Docstring with tuple returns (#62)", () => {
    it("keeps the description of a named return value and adds the new one", () => {
        const doc = [
            "def fun(a) -> Tuple[int, str]:",
            '    """Do it.',
            "",
            "    Returns",
            "    -------",
            "    c : int",
            "        The count.",
            '    """',
            "    return c, d",
            "",
        ].join("\n");
        expect(update(doc, 1, opts("numpy"))).to.contain(
            ["    c : int", "        The count.", "    d : str", "        _description_"].join("\n"),
        );
    });
});

function updateAll(doc: string, o: Options): string {
    let out = doc;
    for (const e of planUpdateAll(doc, o)) {
        out = applyEdit(out, e);
    }
    return out;
}

describe("1.2.0: *args and **kwargs are documented (#171, #70)", () => {
    it("lists *args with its hint and **kwargs without a type placeholder (Google)", () => {
        const doc = "def foo(a, *args: List[int], b=1, **kwargs):\n\n    pass\n";
        expect(gen(doc, 1, opts("google"))).to.equal(
            [
                "def foo(a, *args: List[int], b=1, **kwargs):",
                '    """_summary_',
                "",
                "    Args:",
                "        a (_type_): _description_",
                "        *args (List[int]): _description_",
                "        **kwargs: _description_",
                "        b (int, optional): _description_. Defaults to 1.",
                '    """',
                "    pass",
                "",
            ].join("\n"),
        );
    });

    it("works in Sphinx and NumPy, and a bare * or / is not a parameter", () => {
        const doc = "def foo(a, /, *, key: str, **options: Any):\n\n    pass\n";
        const sphinx = gen(doc, 1, opts("sphinx"));
        expect(sphinx).to.contain(":param **options: _description_\n    :type **options: Any");
        expect(sphinx).not.to.match(/:param [*\/]:/);
        expect(gen(doc, 1, opts("numpy"))).to.contain("**options : Any");
    });

    it("Update Docstring keeps the description of *args", () => {
        const doc = 'def foo(*args, x):\n    """Do.\n\n    Args:\n        *args: The values.\n    """\n    pass\n';
        const out = update(doc, 0, opts("google"));
        expect(out).to.contain("        *args: The values.\n        x (_type_): _description_");
    });
});

describe("1.2.0: an exception raised twice is listed once (#250)", () => {
    it("Raises has one ValueError", () => {
        const doc = "def f(a: int) -> str:\n\n    if a:\n        raise ValueError('x')\n    raise ValueError('y')\n    raise KeyError\n";
        const out = gen(doc, 1, opts("google"));
        expect(out.match(/ValueError: _description_/g)).to.have.length(1);
        expect(out).to.contain("        ValueError: _description_\n        KeyError: _description_");
    });
});

describe("1.2.0: multi-line signatures (#182, #160)", () => {
    it("reads parameters split with backslash continuations", () => {
        const doc = 'def test_func \\\n    ( param_1:str\n    , param_2:str="foo"\n    ):\n\n    return param_1.upper()\n';
        const out = gen(doc, 4, opts("google"));
        expect(out).to.contain('        param_1 (str): _description_\n        param_2 (str, optional): _description_. Defaults to "foo".');
    });

    it("reads parameters followed by comments, even comments holding brackets", () => {
        const doc = "def f(\n    a,  # first (thing\n    b: int,  # second ]\n) -> int:  # done\n\n    return a\n";
        const out = gen(doc, 4, opts("google"));
        expect(out).to.contain("        a (_type_): _description_\n        b (int): _description_\n\n    Returns:\n        int: _description_");
    });

    it("a # inside a default string is not a comment", () => {
        const doc = 'def f(\n    color="#fff",  # hex\n):\n\n    pass\n';
        expect(gen(doc, 3, opts("google"))).to.contain('color (str, optional): _description_. Defaults to "#fff".');
    });

    it("class __init__ with a backslash continuation", () => {
        const doc = "class A:\n\n    def __init__(self, x: int, \\\n                 y: str):\n        pass\n";
        expect(gen(doc, 1, opts("google"))).to.contain("        x (int): _description_\n        y (str): _description_");
    });
});

describe("1.2.0: no redundant Optional with defaults (#228)", () => {
    it("Optional[X], X | None and Union[X, None] are written X when the template says optional", () => {
        const doc = "def f(a: Optional[str] = None, b: int = 3, c: str | None = None, d: Union[int, None] = None):\n\n    pass\n";
        const out = gen(doc, 1, opts("google"));
        expect(out).to.contain("a (str, optional)");
        expect(out).to.contain("b (int, optional)");
        expect(out).to.contain("c (str, optional)");
        expect(out).to.contain("d (int, optional)");
        expect(gen(doc, 1, opts("sphinx"))).to.contain(":type a: str, optional");
        expect(gen(doc, 1, opts("numpy"))).to.contain("a : str, optional");
    });

    it("leaves required Optional parameters and templates without 'optional' alone", () => {
        const doc = "def f(a: Optional[str], b: Optional[int] = None):\n\n    pass\n";
        expect(gen(doc, 1, opts("google"))).to.contain("a (Optional[str]): _description_");
        expect(gen(doc, 1, opts("one-line-sphinx"))).to.contain("Optional[int]");
    });

    it("withoutOptional", () => {
        expect(withoutOptional("Optional[Dict[str, int]]")).to.equal("Dict[str, int]");
        expect(withoutOptional("typing.Optional[str]")).to.equal("str");
        expect(withoutOptional("None | str")).to.equal("str");
        expect(withoutOptional("int | str | None")).to.equal("int | str");
        expect(withoutOptional("Union[int, str, None]")).to.equal("Union[int, str]");
        expect(withoutOptional("Union[int, str]")).to.equal("Union[int, str]");
        expect(withoutOptional("Optional[int] | Optional[str]")).to.equal("Optional[int] | Optional[str]");
        expect(withoutOptional("Literal['a|None', None]")).to.equal("Literal['a|None', None]");
    });
});

describe("1.2.0: typing \"\"\" + Enter with triple-quoted strings around (#253)", () => {
    const q = '"""';
    it("a module-level string after the function no longer blocks the docstring", () => {
        const doc = `import x\n\n${q} need username${q}\n\ndef sign_up(username: str) -> bool:\n    ${q}\n\n${q}\nCREATE TABLE\n${q}\n`;
        expect(docstringIsClosed(doc, 5, 7, q)).to.equal(false);
    });

    it("also when the quotes are typed at column 0 of an empty line", () => {
        const doc = `def sign_up(username: str) -> bool:\n${q}\n\n${q}\nCREATE TABLE\n${q}\n`;
        expect(docstringIsClosed(doc, 1, 3, q)).to.equal(false);
    });

    it("quotes inside a comment line in the body are ignored", () => {
        const doc = `def f(a):\n    # see ${q}x\n    ${q}\n    return a\n`;
        expect(docstringIsClosed(doc, 2, 7, q)).to.equal(false);
    });

    it("still detects the opening quotes of an existing docstring", () => {
        const doc = `def f(a):\n    ${q}\n    Existing.\n    ${q}\n    return a\n`;
        expect(docstringIsClosed(doc, 1, 7, q)).to.equal(true);
    });
});

describe("1.2.0: Epytext format (#93)", () => {
    it("writes @param/@type/@return/@rtype/@raise", () => {
        const doc = "def f(a: int, b='x') -> bool:\n\n    raise ValueError()\n";
        expect(gen(doc, 1, opts("epytext"))).to.equal(
            [
                "def f(a: int, b='x') -> bool:",
                '    """_summary_',
                "",
                "    @param a: _description_",
                "    @type a: int",
                "    @param b: _description_, defaults to 'x'",
                "    @type b: str, optional",
                "    @raise ValueError: _description_",
                "    @return: _description_",
                "    @rtype: bool",
                '    """',
                "    raise ValueError()",
                "",
            ].join("\n"),
        );
        expect(gen(doc, 1, opts("epytext-notypes"))).not.to.contain("@type");
    });

    it("Update Docstring keeps Epytext descriptions", () => {
        const doc = 'def f(a, c):\n    """Do.\n\n    @param a: The a.\n    @type a: int\n    @param old: Gone.\n    """\n    pass\n';
        const out = update(doc, 0, opts("epytext"));
        expect(out).to.contain("@param a: The a.\n    @type a: int\n    @param c: _description_");
        expect(out).not.to.contain("old");
    });
});

describe("1.2.0: updateDocstringsOnSave (#179)", () => {
    const doc = [
        "def f(a, b: int = 2):",
        '    """Do f.',
        "",
        "    Args:",
        "        a (_type_): the a",
        '    """',
        "    return a",
        "",
        "",
        "def g(x):",
        '    """Summary only."""',
        "    return x",
        "",
        "class C:",
        "    def m(self, z):",
        '        """M.',
        "",
        "        Args:",
        "            y: gone",
        '        """',
        "        pass",
        "",
    ].join("\n");

    it("updates every structured docstring, keeps descriptions, leaves summary-only docstrings alone", () => {
        const out = updateAll(doc, opts("google"));
        expect(out).to.contain("        a (_type_): the a\n        b (int, optional): _description_. Defaults to 2.\n\n    Returns:");
        expect(out).to.contain('def g(x):\n    """Summary only."""\n');
        expect(out).to.contain("            z (_type_): _description_\n");
        expect(out).not.to.contain("y: gone");
    });

    it("is idempotent: a second save changes nothing", () => {
        expect(planUpdateAll(updateAll(doc, opts("google")), opts("google"))).to.have.length(0);
    });
});

describe("1.2.0: no trailing whitespace after the closing quotes (#162)", () => {
    it("cursor on an indented blank line", () => {
        const out = gen("def f(a):\n        \n    return a\n", 1, opts("google"));
        for (const line of out.split("\n")) {
            expect(line).to.equal(line.trimEnd());
        }
    });
});

describe("1.2.2", () => {
    const google = (signature: string, body = "pass") =>
        gen(`def f(${signature}):\n    \n    ${body}\n`, 1, opts("google"));

    it("#286: keeps the spaces of a conditional default", () => {
        const out = google('name: str = "John" if is_admin else "Jamy", b=not X');
        expect(out).to.contain('name (str, optional): _description_. Defaults to "John" if is_admin else "Jamy".');
        expect(out).to.contain("Defaults to not X.");
    });

    it("the parameters of a lambda default are not parameters of the function", () => {
        const out = google("a, key=lambda x, y=(1, 2), *z: x, n: int=3");
        expect(out).to.contain("key (function, optional): _description_. Defaults to lambda x, y=(1, 2), *z: x.");
        expect(out).to.contain("n (int, optional): _description_. Defaults to 3.");
        expect(out).to.not.match(/^ +(\*z|y|x)\b/m);
        expect(google("a=lambda: 0, b=1")).to.contain("b (int, optional)");
        expect(google('a=" lambda x", b=1')).to.contain("b (int, optional)");
        expect(google("a=(lambda x: x), b=1")).to.contain("b (int, optional)");
    });

    it("#278: names and strings holding 'yield' or 'return' add no section", () => {
        for (const body of ["strength_yield = 5", "preturn = 5", "obj.yield_ = 1", "x = 'please return it'", "log(f\"will yield {n} rows\")"]) {
            expect(google("a", body), body).to.not.match(/Returns:|Yields:/);
        }
        expect(google("a", "if a: return 1")).to.contain("Returns:");
        expect(google("a", "return 'x'")).to.contain("Returns:");
        expect(google("a", "return [1]")).to.contain("Returns:");
        expect(google("a", "x = yield a")).to.contain("Yields:");
        expect(google("a", "x = (yield 'b')")).to.contain("Yields:");
        expect(google("a", "yield from a")).to.contain("Yields:");
        expect(google("a", "return (\n        1\n    )")).to.contain("Returns:");
    });
});
