# autoDocstring (Maintained): VS Code Python Docstring Generator

Type `"""` and press Enter under a `def` or `class` (or at the top of a file): get a docstring in the Google,
NumPy, Sphinx, Epytext, Doxygen, DocBlockr or PEP 257 format, with parameters, types, defaults, raised exceptions and returns.
Works in `.py` files and in Jupyter notebook cells. **Updates docstrings after a signature change** (Update Docstring / update on save): new parameters added, removed ones dropped, your descriptions kept.

**Docs and migration guide:** https://arvtekearn.github.io/autodocstring-maintained/ (moving from the original, settings, fixes, FAQ).

This is a maintained fork of [autoDocstring](https://github.com/NilsJPWerner/autoDocstring) by Nils Werner
(MIT), whose last release (0.6.1) dates from February 2022. It reads the same `autoDocstring.*` settings, so
your configuration and custom templates keep working. Disable the original to avoid two suggestions.

![Auto Generate Docstrings](images/demo.gif)

## New in 1.2

-   **`*args` and `**kwargs` documented**, with their type hints, in signature order [#171](https://github.com/NilsJPWerner/autoDocstring/issues/171), [#70](https://github.com/NilsJPWerner/autoDocstring/issues/70)
-   **Jupyter notebooks**: Generate/Update Docstring in `.ipynb` code cells, from the right-click menu too [#180](https://github.com/NilsJPWerner/autoDocstring/issues/180)
-   **`autoDocstring.updateDocstringsOnSave`** (off by default): on save, docstrings that have an Args/Returns/Raises part follow their signature; your descriptions are kept [#179](https://github.com/NilsJPWerner/autoDocstring/issues/179)
-   **Epytext format** (`epytext`, `epytext-notypes`), as PyCharm writes it [#93](https://github.com/NilsJPWerner/autoDocstring/issues/93)
-   No more `(Optional[str], optional)`: with a default, `Optional[X]`, `X | None` and `Union[X, None]` are written `X, optional` [#228](https://github.com/NilsJPWerner/autoDocstring/issues/228)
-   An exception raised in several places is listed once in Raises [#250](https://github.com/NilsJPWerner/autoDocstring/issues/250)
-   Signatures split with `\` continuations [#182](https://github.com/NilsJPWerner/autoDocstring/issues/182) or with comments after parameters [#160](https://github.com/NilsJPWerner/autoDocstring/issues/160) are read correctly
-   `"""` + Enter works when module-level triple-quoted strings follow the function, or a comment holds quotes [#253](https://github.com/NilsJPWerner/autoDocstring/issues/253)

## New in 1.1

-   **NumPy: multiple return values** listed one by one, named from `return a, b` and typed from a `Tuple[int, str]` hint ([#62](https://github.com/NilsJPWerner/autoDocstring/issues/62))
-   **`autoDocstring.blankLineAfterLastSection`**: blank line before the closing quotes, for pydocstyle D413 ([#284](https://github.com/NilsJPWerner/autoDocstring/issues/284))
-   Module docstrings stay a summary: no Raises from the module's functions ([#155](https://github.com/NilsJPWerner/autoDocstring/issues/155))

## New in 1.0 (maintained fork)

-   **Class docstrings** document the `__init__` parameters (not the base classes) ([#27](https://github.com/NilsJPWerner/autoDocstring/issues/27), [#246](https://github.com/NilsJPWerner/autoDocstring/issues/246))
-   **Dataclasses, attrs, pydantic, NamedTuple**: class fields become parameters ([#170](https://github.com/NilsJPWerner/autoDocstring/issues/170))
-   **Module docstrings** at the top of a file, not indented ([#152](https://github.com/NilsJPWerner/autoDocstring/issues/152), [#257](https://github.com/NilsJPWerner/autoDocstring/issues/257))
-   **Update Docstring** command: refresh a docstring after changing the signature; your summary, descriptions,
    Returns text and extra sections (Examples, Notes) are kept, new parameters added, removed ones dropped
    ([#28](https://github.com/NilsJPWerner/autoDocstring/issues/28), [#255](https://github.com/NilsJPWerner/autoDocstring/issues/255), [#177](https://github.com/NilsJPWerner/autoDocstring/issues/177))
-   **`autoDocstring.omitHintedTypes`**: leave out types already written as type hints ([#121](https://github.com/NilsJPWerner/autoDocstring/issues/121))
-   Works when the function body contains another triple-quoted string, e.g. an SQL query ([#311](https://github.com/NilsJPWerner/autoDocstring/issues/311), [#238](https://github.com/NilsJPWerner/autoDocstring/issues/238))
-   Correct indentation with aligned continuation lines ([#315](https://github.com/NilsJPWerner/autoDocstring/issues/315)); no stray docstring between statements ([#317](https://github.com/NilsJPWerner/autoDocstring/issues/317))
-   Return types with nested forward references or quotes, multi-line `Literal[...]` ([#248](https://github.com/NilsJPWerner/autoDocstring/issues/248), [#287](https://github.com/NilsJPWerner/autoDocstring/issues/287))
-   Non-ASCII parameter names ([#233](https://github.com/NilsJPWerner/autoDocstring/issues/233)), `def`/`class` inside default strings ([#190](https://github.com/NilsJPWerner/autoDocstring/issues/190)), `/` and `*` markers ([#262](https://github.com/NilsJPWerner/autoDocstring/issues/262))
-   Google format: Returns before Raises, as in the Google style guide ([#244](https://github.com/NilsJPWerner/autoDocstring/issues/244))
-   `generateDocstringOnEnter` is honoured ([#316](https://github.com/NilsJPWerner/autoDocstring/issues/316)); `customTemplatePath` accepts `~`, `${workspaceFolder}`, `${userHome}`, `${env:NAME}` ([#301](https://github.com/NilsJPWerner/autoDocstring/issues/301))
-   Generate Docstring also works with the cursor on the `def` line
-   Unreleased upstream work included: Doxygen format, no HTML escaping
-   Bundled (no runtime dependencies), unit tests, end-to-end tests in VS Code

## Docstring Formats

To turn off type generation in docstrings use the `-notypes` template of the desired format. The docBlockr format is a typed version of PEP0257.

-   [docBlockr](docs/docblockr.md)
-   [doxygen](docs/doxygen.md)
-   [epytext](docs/epytext.md) (1.2)
-   [google](docs/google.md)
-   [numpy](docs/numpy.md)
-   [one-line-sphinx](docs/one-line-sphinx.md)
-   [pep257](docs/pep257.md)
-   [sphinx](docs/sphinx.md)

## Usage

Put the cursor on the line directly below the definition (or on the `def` line), or at the top of a file
for a module docstring.

-   Press enter after opening docstring with triple quotes (configurable `"""` or `'''`)
-   Keyboard shortcut: `ctrl+shift+2` or `cmd+shift+2` for mac (command `autoDocstringMaintained.generateDocstring`;
    the original `autoDocstring.generateDocstring` id also works when the original extension is not installed)
-   Command: `autoDocstring: Generate Docstring`, right click menu: `Generate Docstring`
-   Update an existing docstring: `autoDocstring: Update Docstring (keep descriptions)`, `ctrl+shift+alt+2`

## Keep docstrings true in CI

This extension writes and updates docstrings in the editor. [docdrift](https://github.com/marketplace/actions/docstring-drift-fix),
by the same maintainers, checks them in pull requests: it reports docstrings whose Args, Returns or Raises no longer match
the signature, only in the functions the pull request changed, and can fix them (Google, NumPy, Sphinx).
Use it as a GitHub Action, or on the command line with `pip install docstring-drift` ([PyPI](https://pypi.org/project/docstring-drift/)).

A paid add-on for whole-workspace work is being considered, not built: [see what it would do and say if you would pay for it](https://arvtekearn.github.io/autodocstring-maintained/pro/).

## Extension Settings

This extension contributes the following settings:

-   `autoDocstring.docstringFormat`: Switch between different docstring formats
-   `autoDocstring.customTemplatePath`: Path to a custom docstring template (absolute, relative to the workspace folder, or with `~`, `${workspaceFolder}`, `${env:NAME}`)
-   `autoDocstring.generateDocstringOnEnter`: Generate the docstring on pressing enter after opening docstring
-   `autoDocstring.includeExtendedSummary`: Include extended summary section in docstring
-   `autoDocstring.includeName`: Include function name at the start of docstring
-   `autoDocstring.startOnNewLine`: New line before summary placeholder
-   `autoDocstring.guessTypes`: Infer types from type hints, default values and variable names
-   `autoDocstring.omitHintedTypes`: Leave out types already given as type hints in the signature
-   `autoDocstring.blankLineAfterLastSection`: Blank line before the closing quotes when there are sections (pydocstyle D413)
-   `autoDocstring.updateDocstringsOnSave`: Update the file's structured docstrings to match their signatures on save (default off)
-   `autoDocstring.quoteStyle`: The style of quotes for docstrings

## Custom Docstring Templates

This extension now supports custom templates. The extension uses the [mustache.js](https://github.com/janl/mustache.js/) templating engine. To use a custom template create a .mustache file and specify its path using the `customTemplatePath` configuration. View the included google docstring [template](src/docstring/templates/google.mustache) for a usage example. The following tags are available for use in custom templates.

### Variables

```
{{name}}                        - name of the function
{{summaryPlaceholder}}          - _summary_ placeholder
{{extendedSummaryPlaceholder}}  - [extended_summary] placeholder
```

### Sections

```
{{#args}}                       - iterate over function arguments
    {{var}}                     - variable name
    {{typePlaceholder}}         - _type_ or guessed type  placeholder
    {{descriptionPlaceholder}}  - _description_ placeholder
{{/args}}

{{#kwargs}}                     - iterate over function kwargs
    {{var}}                     - variable name
    {{typePlaceholder}}         - _type_ or guessed type placeholder
    {{&default}}                - default value (& unescapes the variable)
    {{descriptionPlaceholder}}  - _description_ placeholder
{{/kwargs}}

{{#exceptions}}                 - iterate over exceptions
    {{type}}                    - exception type
    {{descriptionPlaceholder}}  - _description_ placeholder
{{/exceptions}}

{{#yields}}                     - iterate over yields
    {{typePlaceholder}}         - _type_ placeholder
    {{descriptionPlaceholder}}  - _description_ placeholder
{{/yields}}

{{#returns}}                    - iterate over returns
    {{typePlaceholder}}         - _type_ placeholder
    {{descriptionPlaceholder}}  - _description_ placeholder
{{/returns}}

{{#returnValues}}               - each value of a tuple return (else the single return), 1.1+
    {{var}}                     - variable name from `return a, b`, if known
    {{typePlaceholder}}         - _type_ or element type of a Tuple[...] hint
    {{descriptionPlaceholder}}  - _description_ placeholder
{{/returnValues}}
```

### Additional Sections

```
{{#argsExist}}          - display contents if args exist
{{/argsExist}}

{{#kwargsExist}}        - display contents if kwargs exist
{{/kwargsExist}}

{{#parametersExist}}    - display contents if args or kwargs exist
{{/parametersExist}}

{{#exceptionsExist}}    - display contents if exceptions exist
{{/exceptionsExist}}

{{#yieldsExist}}        - display contents if returns exist
{{/yieldsExist}}

{{#returnsExist}}       - display contents if returns exist
{{/returnsExist}}

{{#placeholder}}        - makes contents a placeholder
{{/placeholder}}
```

## Changelog

Check the [CHANGELOG.md](CHANGELOG.md) for any version changes.

## autoDocstring not working?

-   Nothing happens after `"""` + Enter: the cursor must be on the line right below the `def`/`class` line (or at the top of the file); check `autoDocstring.generateDocstringOnEnter` is on, and that the original autoDocstring is disabled (two extensions answer the same keys).
-   `command 'autoDocstring.generateDocstring' not found`: your keybinding uses the original id; it works here when the original is not installed, or use `autoDocstringMaintained.generateDocstring`.
-   More answers: [troubleshooting and FAQ](https://arvtekearn.github.io/autodocstring-maintained/).

## Reporting issues

Report issues with this fork on its [issues page](https://github.com/ArvtekEarn/autodocstring-maintained/issues), with the code and the line you generated on.

## Contributing

The source code of this fork is on [GitHub](https://github.com/ArvtekEarn/autodocstring-maintained); the original is [NilsJPWerner/autoDocstring](https://github.com/NilsJPWerner/autoDocstring). Pull requests and bug reports are welcome.

-   To contribute, fork the project and open a pull request against `main`, with a test for the fix.
-   There is no official contribution guide or code of conduct yet, but please follow the standard open source norms and be respectful in any comments you make.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details

---

Built with AI coding agents; every release is reviewed and approved by the maintainer.
