// Will be set in extension activation.
type ExtensionRoot = { path?: string };
export const extensionRoot: ExtensionRoot = { path: "" };

export const debug = false;
/** Settings namespace, shared with the original extension so existing settings keep working. */
export const extensionID = "autoDocstring";
export const generateDocstringCommand = "autoDocstringMaintained.generateDocstring";
export const updateDocstringCommand = "autoDocstringMaintained.updateDocstring";
/** The original extension's command id: also registered when the original is not installed. */
export const legacyGenerateDocstringCommand = "autoDocstring.generateDocstring";
export const originalExtensionId = "njpwerner.autodocstring";
export const proInterestCommand = "autoDocstringMaintained.proInterest";
/** Page about the planned Pro add-on (not built, not on sale). `from=ext` lets the page tell these visits from README ones. */
export const proInterestUrl = "https://arvtekearn.github.io/autodocstring-maintained/pro/?from=ext";
