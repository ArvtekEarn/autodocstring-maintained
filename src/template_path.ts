import * as os from "os";
import * as path from "path";

/**
 * Expands `~`, `${workspaceFolder}`, `${userHome}` and `${env:NAME}` in customTemplatePath (#301)
 * and resolves relative paths against the document's workspace folder (multi-root safe).
 */
export function resolveTemplatePath(
    raw: string,
    workspaceFolder: string | undefined,
    env: NodeJS.ProcessEnv = process.env,
    home = os.homedir(),
): string {
    let p = raw
        .replace(/\$\{workspaceFolder\}/g, workspaceFolder ?? "")
        .replace(/\$\{userHome\}/g, home)
        .replace(/\$\{env:([^}]+)\}/g, (_, name: string) => env[name] ?? "");
    if (p === "~" || p.startsWith("~/") || p.startsWith("~\\")) {
        p = path.join(home, p.slice(1));
    }
    if (!path.isAbsolute(p) && workspaceFolder) {
        p = path.join(workspaceFolder, p);
    }
    return p;
}
