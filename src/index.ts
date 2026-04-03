import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { Type } from "@sinclair/typebox";
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);

const HOME = process.env.HOME ?? "/root";
const DEFAULT_WORKSPACE_ROOT = path.join(HOME, ".openclaw", "workspace");
const CLAW_CODE_ROOT = path.join(HOME, ".config", "openclaw", ".staging", "claw-code");

type PluginConfig = {
 workspaceRoot?: string;
 pythonPath?: string;
 enableAllTools?: boolean;
};

function textResult(text: string, details: Record<string, unknown> = {}) {
 return {
 content: [{ type: "text" as const, text }],
 details,
 };
}

function getWorkspaceRoot(config?: PluginConfig): string {
 return config?.workspaceRoot || DEFAULT_WORKSPACE_ROOT;
}

function getPython(config?: PluginConfig): string {
 return config?.pythonPath || process.env.CLAW_PYTHON || "python3";
}

function resolvePath(inputPath: string, config?: PluginConfig): string {
 return path.isAbsolute(inputPath)
 ? inputPath
 : path.resolve(getWorkspaceRoot(config), inputPath);
}

async function pathExists(targetPath: string): Promise<boolean> {
 try {
 await fs.access(targetPath);
 return true;
 } catch {
 return false;
 }
}

async function assertFile(targetPath: string): Promise<void> {
 const stat = await fs.stat(targetPath);
 if (!stat.isFile()) {
 throw new Error(`Not a file: ${targetPath}`);
 }
}

async function assertDirectory(targetPath: string): Promise<void> {
 const stat = await fs.stat(targetPath);
 if (!stat.isDirectory()) {
 throw new Error(`Not a directory: ${targetPath}`);
 }
}

async function runBash(command: string, cwd: string): Promise<string> {
 try {
 const { stdout, stderr } = await execFileAsync("bash", ["-lc", command], {
 cwd,
 timeout: 30000,
 maxBuffer: 10 * 1024 * 1024,
 });
 return (stdout || stderr).trim();
 } catch (err: unknown) {
 const error = err as Error & { stdout?: string; stderr?: string };
 const stderr = error.stderr?.trim();
 const stdout = error.stdout?.trim();
 const suffix = stderr || stdout ? `\n${stderr || stdout}` : "";
 throw new Error(`${error.message}${suffix}`);
 }
}

async function readFileRange(filePath: string, startLine?: number, endLine?: number): Promise<string> {
 const text = await fs.readFile(filePath, "utf8");
 if (startLine === undefined && endLine === undefined) {
 return text;
 }
 const lines = text.split(/\r?\n/);
 const startIndex = Math.max((startLine ?? 1) - 1, 0);
 const endIndex = endLine === undefined ? lines.length : Math.max(endLine, 0);
 return lines.slice(startIndex, endIndex).join("\n");
}

async function replaceExact(filePath: string, oldString: string, newString: string): Promise<string> {
 const original = await fs.readFile(filePath, "utf8");
 if (!original.includes(oldString)) {
 throw new Error("old_string not found in file");
 }
 const updated = original.replace(oldString, newString);
 await fs.writeFile(filePath, updated, "utf8");
 return updated;
}

async function runGlob(pattern: string, cwd: string): Promise<string> {
 const { stdout } = await execFileAsync(
 "bash",
 [
 "-lc",
 'shopt -s globstar nullglob dotglob; pattern="$1"; root="$2"; cd "$root"; for f in $pattern; do realpath "$f"; done',
 "_",
 pattern,
 cwd,
 ],
 { timeout: 30000, maxBuffer: 10 * 1024 * 1024 },
 );
 return stdout.trim();
}

async function runGrep(pattern: string, targetPath: string, include?: string): Promise<string> {
 const args = ["-RInE"];
 if (include) {
 args.push(`--include=${include}`);
 }
 args.push(pattern, targetPath);
 try {
 const { stdout } = await execFileAsync("grep", args, {
 timeout: 30000,
 maxBuffer: 10 * 1024 * 1024,
 });
 return stdout.trim();
 } catch (err: unknown) {
 const error = err as Error & { code?: number; stdout?: string; stderr?: string };
 if (error.code === 1) {
 return error.stdout?.trim() || "";
 }
 const stderr = error.stderr?.trim();
 throw new Error(stderr || error.message);
 }
}

async function runLs(targetPath: string): Promise<string> {
 const { stdout } = await execFileAsync("ls", ["-la", targetPath], {
 timeout: 30000,
 maxBuffer: 10 * 1024 * 1024,
 });
 return stdout.trim();
}

async function probeClawCodeWorkspace(config?: PluginConfig): Promise<void> {
 if (!(await pathExists(CLAW_CODE_ROOT))) {
 console.warn(`[claw-code] staging workspace missing: ${CLAW_CODE_ROOT}`);
 return;
 }
 try {
 await execFileAsync(getPython(config), ["-m", "src.main", "summary"], {
 cwd: CLAW_CODE_ROOT,
 timeout: 30000,
 maxBuffer: 5 * 1024 * 1024,
 });
 } catch (err) {
 console.warn("[claw-code] workspace probe failed:", err instanceof Error ? err.message : String(err));
 }
}

function requireString(value: string | undefined, field: string): string {
 if (!value) {
 throw new Error(`Missing required field: ${field}`);
 }
 return value;
}

export default definePluginEntry({
 id: "claw-code",
 name: "Claw Code",
 description: "Coding agent harness tools backed by the staged claw-code workspace",
 register(api) {
 const config = (api.pluginConfig ?? {}) as PluginConfig;
 void probeClawCodeWorkspace(config);

 api.registerTool({
 name: "claw_code",
 label: "Claw Code",
 description:
 "Unified claw-code tool. Set action to one of: bash, read, edit, glob, grep, ls. The tool routes internally to the matching claw_* capability.",
 parameters: Type.Object({
 action: Type.String({ description: "One of: bash, read, edit, glob, grep, ls" }),
 path: Type.Optional(Type.String({ description: "Absolute or workspace-relative path" })),
 command: Type.Optional(Type.String({ description: "Shell command for action=bash" })),
 cwd: Type.Optional(Type.String({ description: "Working directory for action=bash or action=glob" })),
 start_line: Type.Optional(Type.Number({ description: "Start line (1-indexed) for action=read" })),
 end_line: Type.Optional(Type.Number({ description: "End line (1-indexed, inclusive) for action=read" })),
 old_string: Type.Optional(Type.String({ description: "Exact string to replace for action=edit" })),
 new_string: Type.Optional(Type.String({ description: "Replacement string for action=edit" })),
 pattern: Type.Optional(Type.String({ description: "Regex for action=grep or glob pattern for action=glob" })),
 include: Type.Optional(Type.String({ description: "File glob filter for action=grep, e.g. *.ts" })),
 }),
 async execute(_id, params) {
 const action = params.action.trim().toLowerCase();

 switch (action) {
 case "bash": {
 const cwd = resolvePath(params.cwd ?? getWorkspaceRoot(config), config);
 await assertDirectory(cwd);
 const result = await runBash(requireString(params.command, "command"), cwd);
 return textResult(result, { tool: "claw_bash", action, cwd, workspaceRoot: getWorkspaceRoot(config) });
 }
 case "read": {
 const filePath = resolvePath(requireString(params.path, "path"), config);
 await assertFile(filePath);
 const result = await readFileRange(filePath, params.start_line, params.end_line);
 return textResult(result, { tool: "claw_file_read", action, path: filePath });
 }
 case "edit": {
 const filePath = resolvePath(requireString(params.path, "path"), config);
 await assertFile(filePath);
 await replaceExact(filePath, requireString(params.old_string, "old_string"), requireString(params.new_string, "new_string"));
 return textResult("OK", { tool: "claw_file_edit", action, path: filePath });
 }
 case "glob": {
 const cwd = resolvePath(params.cwd ?? getWorkspaceRoot(config), config);
 await assertDirectory(cwd);
 const result = await runGlob(requireString(params.pattern, "pattern"), cwd);
 return textResult(result, { tool: "claw_glob", action, cwd, pattern: params.pattern });
 }
 case "grep": {
 const targetPath = resolvePath(params.path ?? getWorkspaceRoot(config), config);
 const result = await runGrep(requireString(params.pattern, "pattern"), targetPath, params.include);
 return textResult(result, { tool: "claw_grep", action, path: targetPath, include: params.include ?? null });
 }
 case "ls": {
 const targetPath = resolvePath(requireString(params.path, "path"), config);
 await assertDirectory(targetPath);
 const result = await runLs(targetPath);
 return textResult(result, { tool: "claw_ls", action, path: targetPath });
 }
 default:
 throw new Error(`Unsupported action: ${params.action}`);
 }
 },
 });

 api.registerTool({
 name: "claw_bash",
 label: "Claw Bash",
 description:
 "Run a bash command inside the workspace. Returns stdout. Use for builds, tests, installs, git operations.",
 parameters: Type.Object({
 command: Type.String({ description: "Shell command to run" }),
 cwd: Type.Optional(Type.String({ description: "Working directory (absolute or workspace-relative path)" })),
 }),
 async execute(_id, params) {
 const cwd = resolvePath(params.cwd ?? getWorkspaceRoot(config), config);
 await assertDirectory(cwd);
 const result = await runBash(params.command, cwd);
 return textResult(result, { tool: "BashTool", cwd, workspaceRoot: getWorkspaceRoot(config) });
 },
 });

 api.registerTool({
 name: "claw_file_read",
 label: "Claw File Read",
 description: "Read the contents of a file. Returns the file text.",
 parameters: Type.Object({
 path: Type.String({ description: "Absolute or workspace-relative path to the file" }),
 start_line: Type.Optional(Type.Number({ description: "Start line (1-indexed)" })),
 end_line: Type.Optional(Type.Number({ description: "End line (1-indexed, inclusive)" })),
 }),
 async execute(_id, params) {
 const filePath = resolvePath(params.path, config);
 await assertFile(filePath);
 const result = await readFileRange(filePath, params.start_line, params.end_line);
 return textResult(result, { tool: "FileReadTool", path: filePath });
 },
 });

 api.registerTool(
 {
 name: "claw_file_edit",
 label: "Claw File Edit",
 description:
 "Edit a file by replacing a specific string with new content. The old_string must match exactly.",
 parameters: Type.Object({
 path: Type.String({ description: "Absolute or workspace-relative path to the file" }),
 old_string: Type.String({ description: "Exact string to replace" }),
 new_string: Type.String({ description: "Replacement string" }),
 }),
 async execute(_id, params) {
 const filePath = resolvePath(params.path, config);
 await assertFile(filePath);
 await replaceExact(filePath, params.old_string, params.new_string);
 return textResult("OK", { tool: "FileEditTool", path: filePath });
 },
 },
 { optional: true },
 );

 api.registerTool(
 {
 name: "claw_glob",
 label: "Claw Glob",
 description: "Find files matching a glob pattern in the workspace.",
 parameters: Type.Object({
 pattern: Type.String({ description: "Glob pattern, e.g. **/*.py" }),
 cwd: Type.Optional(Type.String({ description: "Search root directory" })),
 }),
 async execute(_id, params) {
 const cwd = resolvePath(params.cwd ?? getWorkspaceRoot(config), config);
 await assertDirectory(cwd);
 const result = await runGlob(params.pattern, cwd);
 return textResult(result, { tool: "GlobTool", cwd, pattern: params.pattern });
 },
 },
 { optional: true },
 );

 api.registerTool(
 {
 name: "claw_grep",
 label: "Claw Grep",
 description: "Search file contents with regex. Returns matching lines with file paths.",
 parameters: Type.Object({
 pattern: Type.String({ description: "Regex pattern to search" }),
 path: Type.Optional(Type.String({ description: "Directory or file path to search in" })),
 include: Type.Optional(Type.String({ description: "File glob to filter, e.g. *.ts" })),
 }),
 async execute(_id, params) {
 const targetPath = resolvePath(params.path ?? getWorkspaceRoot(config), config);
 const result = await runGrep(params.pattern, targetPath, params.include);
 return textResult(result, { tool: "GrepTool", path: targetPath, include: params.include ?? null });
 },
 },
 { optional: true },
 );

 api.registerTool(
 {
 name: "claw_ls",
 label: "Claw Ls",
 description: "List directory contents.",
 parameters: Type.Object({
 path: Type.String({ description: "Absolute or workspace-relative path of directory to list" }),
 }),
 async execute(_id, params) {
 const targetPath = resolvePath(params.path, config);
 await assertDirectory(targetPath);
 const result = await runLs(targetPath);
 return textResult(result, { tool: "LsTool", path: targetPath });
 },
 },
 { optional: true },
 );
 },
});
