# Change Log

## 1.2.3 - 2026-12-23 (maintained fork)

-   New command in the palette: `autoDocstring: Document a Whole Project (Pro, planned): tell us if you want it`. The feature does not exist yet: the command opens [a web page](https://arvtekearn.github.io/autodocstring-maintained/pro/) that describes it and asks if you would pay for it. The page keeps anonymous totals of visits and clicks
-   The extension itself still sends nothing: no telemetry, no network call, and no pop-up about this. The page opens only when you run the command

## 1.2.2 - 2026-12-22 (maintained fork)

-   A default value keeps its spaces: `"John" if is_admin else "Jamy"`, not `"John"ifis_adminelse"Jamy"` ([#286](https://github.com/NilsJPWerner/autoDocstring/issues/286))
-   A `lambda x, y: ...` default no longer adds its own parameters to the docstring, and is typed as a function
-   No false Returns/Yields section from a variable such as `strength_yield` or from a string that contains "return" or "yield" ([#278](https://github.com/NilsJPWerner/autoDocstring/issues/278))
-   README: checking docstrings in CI with docdrift

## 1.2.1 - 2026-12-13 (maintained fork)

-   Listing: README and description say that docstrings are updated after a signature change (Update Docstring / `updateDocstringsOnSave`). No code change.

## 1.2.0 - 2026-12-13 (maintained fork)

-   `*args` and `**kwargs` are documented, with their type hints, in signature order ([#171](https://github.com/NilsJPWerner/autoDocstring/issues/171), [#70](https://github.com/NilsJPWerner/autoDocstring/issues/70))
-   Jupyter notebook cells: Generate/Update Docstring from the right-click menu in `.ipynb` code cells ([#180](https://github.com/NilsJPWerner/autoDocstring/issues/180))
-   New setting `updateDocstringsOnSave` (default off): structured docstrings follow their signature on save, descriptions kept ([#179](https://github.com/NilsJPWerner/autoDocstring/issues/179))
-   New formats `epytext` and `epytext-notypes` ([#93](https://github.com/NilsJPWerner/autoDocstring/issues/93))
-   No redundant `Optional[...]` next to "optional" for parameters with defaults ([#228](https://github.com/NilsJPWerner/autoDocstring/issues/228))
-   Exceptions raised several times are listed once ([#250](https://github.com/NilsJPWerner/autoDocstring/issues/250))
-   Signatures with `\` continuations ([#182](https://github.com/NilsJPWerner/autoDocstring/issues/182)) or comments after parameters ([#160](https://github.com/NilsJPWerner/autoDocstring/issues/160))
-   `"""` + Enter no longer blocked by module-level triple-quoted strings below, or by quotes in comments ([#253](https://github.com/NilsJPWerner/autoDocstring/issues/253))
-   Test for no trailing whitespace after the closing quotes ([#162](https://github.com/NilsJPWerner/autoDocstring/issues/162))
-   README: troubleshooting section, issues link to this fork

## 1.1.0 - 2026-12 (maintained fork)

-   NumPy formats: multiple return values listed one by one, named from `return a, b` and typed from a `Tuple[...]` hint; Update Docstring keeps their descriptions ([#62](https://github.com/NilsJPWerner/autoDocstring/issues/62))
-   New setting `blankLineAfterLastSection` for pydocstyle D413 ([#284](https://github.com/NilsJPWerner/autoDocstring/issues/284))
-   Module docstrings no longer list exceptions from the module's functions (test added, [#155](https://github.com/NilsJPWerner/autoDocstring/issues/155))
-   New template section `returnValues` for custom templates
-   Marketplace: description, keywords and docs homepage for search

## 1.0.0 - 2026-12-08 (maintained fork, publisher arvtekearn)

-   Class docstrings document `__init__` parameters; base classes are no longer listed as arguments (#27, #246)
-   Dataclass / attrs / pydantic / NamedTuple fields documented (#170)
-   Module docstrings at the top of a file, unindented (#152, #257, #197, #226)
-   New command Update Docstring: keeps summary, descriptions and extra sections (#28, #255, #177)
-   New setting `omitHintedTypes` (#121)
-   Triple-quoted strings in the body no longer block generation (#311, #238, #68)
-   Docstring indentation follows the body (#315); refuses to insert outside a def/class (#317)
-   Return annotations with nested quotes / forward references, multi-line annotations (#248, #287)
-   Non-ASCII names (#233, #183); `def`/`class` inside default strings (#190); `/` and `*` (#262)
-   Google template: Returns/Yields before Raises (#244)
-   `generateDocstringOnEnter` honoured (#316); variables in `customTemplatePath` (#301); multi-root workspaces
-   `$` and `}` in defaults no longer break the snippet
-   Generate Docstring with the cursor on the def line inserts below the header
-   Bundled with esbuild, TypeScript 5, no runtime dependencies

## Upstream, unreleased (included in 1.0.0)

-   Added doxygen format support ([#120](https://github.com/NilsJPWerner/autoDocstring/issues/120)) (@daluar @PhilipNelson5)
-   Disable HTML-escaping behavior globally ([#235](https://github.com/NilsJPWerner/autoDocstring/issues/235)) (@PhilipNelson5)

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.6.1...master)

## [0.6.1](https://github.com/NilsJPWerner/autoDocstring/tree/v0.6.1) - 2022-02-15

-   Rename oneline-rst to one-line-sphinx
-   Remove oneline-rst-notypes as provided format
-   Documentation: Add examples of docstrings formats ([#224](https://github.com/NilsJPWerner/autoDocstring/issues/224))

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.5.4...v0.6.0)

## [0.6.0](https://github.com/NilsJPWerner/autoDocstring/tree/v0.6.0) - 2022-02-13

-   Added one line sphinx format support ([#169](https://github.com/NilsJPWerner/autoDocstring/issues/169)) (@sam-hoffman @afarntrog)
-   Switched to github actions ([#214](https://github.com/NilsJPWerner/autoDocstring/issues/214)) (@s-weigand)
-   Switched placeholder wrapper from square brackets to underscore ([#220](https://github.com/NilsJPWerner/autoDocstring/issues/220))
-   Add untyped versions of docstring formats ([#209](https://github.com/NilsJPWerner/autoDocstring/issues/209)) (@Lef-F)
-   Updated javascript dependencies ([#222](https://github.com/NilsJPWerner/autoDocstring/issues/222))
-   Added more extensive debug logging
-   Added PEP 604 type hint support for pipes ([#218](https://github.com/NilsJPWerner/autoDocstring/issues/218)) (@s-weigand)
-   Fixed bug: Broken quoted type hint forward references ([#157](https://github.com/NilsJPWerner/autoDocstring/issues/157)) (@IniasP)
-   Fixed bug: Extra underscore in numpy template ([#216](https://github.com/NilsJPWerner/autoDocstring/issues/216)) (@s-weigand)
-   Fixed bug: Extra newlines between sections in some cases ([#203](https://github.com/NilsJPWerner/autoDocstring/issues/203)) (@shaperilio)
-   Fixed bug: Incorrectly parses Literal type hints ([#223](https://github.com/NilsJPWerner/autoDocstring/issues/223))
-   Documentation: Quotes clarification ([#211](https://github.com/NilsJPWerner/autoDocstring/issues/211)) (@johschmitz)

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.5.4...v0.6.0)

## [0.5.4](https://github.com/NilsJPWerner/autoDocstring/tree/v0.5.4) - 2020-11-17

-   Added Starlark support ([#139](https://github.com/NilsJPWerner/autoDocstring/issues/139)) (@UebelAndre)
-   Fixed bug: Ignore "raise" in comments ([#138](https://github.com/NilsJPWerner/autoDocstring/issues/138)) (@bastienboutonnet)
-   Fixed bug: Discard lines that are only comments ([#146](https://github.com/NilsJPWerner/autoDocstring/issues/146)) (@HaaLeo)

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.5.3...v0.5.4)

## [0.5.3](https://github.com/NilsJPWerner/autoDocstring/tree/v0.5.3) - 2020-06-03

-   Changed default docstring type to google
-   Added better logging and stack traces for errors
-   Fixed bug: Comments in multiline function definition are not ignored ([#77](https://github.com/NilsJPWerner/autoDocstring/issues/77))
-   Fixed bug: Parse quoted type hints ([#138](https://github.com/NilsJPWerner/autoDocstring/issues/138)) (@bastienboutonnet)
-   Fixed bug: Parsing fails when activated on first line ([#139](https://github.com/NilsJPWerner/autoDocstring/issues/139))
-   Fixed bug: Unclear error when a document type is not supported. e.g. notebooks

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.5.2...v0.5.3)

## [0.5.2](https://github.com/NilsJPWerner/autoDocstring/tree/v0.5.2) - 2020-05-17

-   Fixed bug: Multiline function definitions are not parsed correctly ([#74](https://github.com/NilsJPWerner/autoDocstring/issues/74))
-   Fixed bug: No indentation if function is blank ([#117](https://github.com/NilsJPWerner/autoDocstring/issues/117)) (@rileypeterson)
-   Fixed bug: CompletionItem not appearing after triple single quote ([#125](https://github.com/NilsJPWerner/autoDocstring/issues/125))

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.5.1...v0.5.2)

## [0.5.1](https://github.com/NilsJPWerner/autoDocstring/tree/v0.5.1) - 2020-04-28

-   Fixed bug: No completion item in CRLF documents ([#118](https://github.com/NilsJPWerner/autoDocstring/issues/118))

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.5.0...v0.5.1)

## [0.5.0](https://github.com/NilsJPWerner/autoDocstring/tree/v0.5.0) - 2020-04-21

-   Added remote usage capabilities
-   Switched to completionItem API and improved activation detection
-   Added integration tests
-   Fixed bug: Trailing whitespace on blank lines ([#99](https://github.com/NilsJPWerner/autoDocstring/issues/99))
-   Fixed bug: Lines are parsed after end of function
-   Fixed bug: Wrong docstring for yield-only generator ([#91](https://github.com/NilsJPWerner/autoDocstring/issues/91)) (@HaaLeo)
-   Fixed bug: Comments in definition cause parsing errors ([#110](https://github.com/NilsJPWerner/autoDocstring/issues/110))

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.4.0...v0.5.0)

## [0.4.0](https://github.com/NilsJPWerner/autoDocstring/tree/v0.4.0) - 2019-11-13

-   Omit `-> None` return annotation (@HaaLeo)
-   Add support for yields (@HaaLeo)
-   Add support for relative paths in `customTemplatePath` configuration (@s-kovacevic)
-   Indent correctly on `> Generate Docstring` command

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.3.0...v0.4.0)

## [0.3.0](https://github.com/NilsJPWerner/autoDocstring/tree/v0.3.0) - 2019-04-16

-   Switched to mustache.js for templating
-   Added support for custom templating
-   Fixed bug - newline after generating docstring

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.2.3...v0.3.0)

## [0.2.3](https://github.com/NilsJPWerner/autoDocstring/tree/v0.2.3) - 2018-07-23

-   Added support for single quotes (@Modelmat)
-   Bugfixes (@chirieac, @md2perpe)

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.2.1...v0.2.3)

## [0.2.1](https://github.com/NilsJPWerner/autoDocstring/tree/v0.2.1) - 2018-04-15

-   Bugfixes
-   Added includeName option to include function name in docstring
-   Added newlineBeforeSummary option
-   Removed test functions from install script

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.2.1...v0.2.3)

## [0.2.0](https://github.com/NilsJPWerner/autoDocstring/tree/v0.2.0) - 2018-02-28

-   Rewrote parser to tokenize parameters. Should deal with string and array kwargs better
-   Added type inference using type hints, kwarg defaults, and var names
-   Improved the closed docstring check
-   Added unit tests for parser

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.1.4...v0.2.0)

## [0.1.4](https://github.com/NilsJPWerner/autoDocstring/tree/v0.1.4) - 2018-01-17

-   Add Sphinx and Numpy formatters

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.1.3...v0.1.4)

## [0.1.3](https://github.com/NilsJPWerner/autoDocstring/tree/v0.1.3) - 2018-01-01

-   Bugfixes
-   Better documentation
-   Fixed parsers

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.1.2...v0.1.3)

## [0.1.2](https://github.com/NilsJPWerner/autoDocstring/tree/v0.1.2) - 2017-11-22

-   Changed name, added logo, cleaned up readme, and added explanatory gif
-   Will get better at change logs!

[All Changes](https://github.com/NilsJPWerner/autoDocstring/compare/v0.1.0...v0.1.2)

## [0.1.0](https://github.com/NilsJPWerner/autoDocstring/tree/v0.1.0) - 2017-11-18

-   Supports google and typed PEP0257 style docstrings
-   Supports automatic creation on enter after triple quotes
-   Supports activation through context menu and command palette
