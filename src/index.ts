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
 clawCodeRoot?: string;
 pythonPath?: string;
 allowBash?: boolean;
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

function getClawCodeRoot(config?: PluginConfig): string {
 return config?.clawCodeRoot || process.env.CLAW_CODE_ROOT || CLAW_CODE_ROOT;
}

function getPython(config?: PluginConfig): string {
 return config?.pythonPath || process.env.CLAW_PYTHON || "python3";
}

function isBashAllowed(config?: PluginConfig): boolean {
 return config?.allowBash === true;
}

function getNormalizedWorkspaceRoot(config?: PluginConfig): string {
 return path.resolve(getWorkspaceRoot(config));
}

function assertWithinWorkspace(targetPath: string, config?: PluginConfig): string {
 const workspaceRoot = getNormalizedWorkspaceRoot(config);
 const resolved = path.resolve(targetPath);
 const relative = path.relative(workspaceRoot, resolved);
 const inside = relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
 if (!inside) {
  throw new Error(`Path escapes workspaceRoot: ${resolved}`);
 }
 return resolved;
}

function resolvePath(inputPath: string, config?: PluginConfig): string {
 const workspaceRoot = getNormalizedWorkspaceRoot(config);
 const resolved = path.isAbsolute(inputPath)
 ? path.resolve(inputPath)
 : path.resolve(workspaceRoot, inputPath);
 return assertWithinWorkspace(resolved, config);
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

async function getVerifiedClawCodeRoot(config?: PluginConfig): Promise<string> {
 const clawCodeRoot = getClawCodeRoot(config);
 await assertDirectory(clawCodeRoot);
 await assertFile(path.join(clawCodeRoot, "src", "main.py"));
 return clawCodeRoot;
}

function assertBashAllowed(config?: PluginConfig): void {
 if (!isBashAllowed(config)) {
  throw new Error("Bash is disabled for claw-code. Set plugins.entries.claw-code.config.allowBash=true to enable it.");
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
 const matchCount = original.split(oldString).length - 1;
 if (matchCount === 0) {
 throw new Error("old_string not found in file");
 }
 if (matchCount > 1) {
  throw new Error(`old_string must be unique in file; found ${matchCount} matches`);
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

async function runClawCodeCli(args: string[], config?: PluginConfig): Promise<string> {
 const clawCodeRoot = await getVerifiedClawCodeRoot(config);
 try {
  const { stdout, stderr } = await execFileAsync(getPython(config), ["-m", "src.main", ...args], {
   cwd: clawCodeRoot,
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

async function probeClawCodeWorkspace(config?: PluginConfig): Promise<void> {
 const clawCodeRoot = getClawCodeRoot(config);
 if (!(await pathExists(clawCodeRoot))) {
 console.warn(`[claw-code] staging workspace missing: ${clawCodeRoot}`);
  return;
 }
 try {
  await execFileAsync(getPython(config), ["-m", "src.main", "summary"], {
 cwd: clawCodeRoot,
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
 "Unified claw-code tool. Everyday actions: summary, route, bootstrap, read, grep, ls, edit. Deep bridge actions: manifest, setup-report, command-graph, tool-pool, bootstrap-graph, parity-audit, flush-transcript, turn-loop, load-session, exec-command, exec-tool. Debug/maintainer actions: commands, tools, show-command, show-tool, glob, bash.",
 parameters: Type.Object({
 action: Type.String({ description: "One of: bash, read, edit, glob, grep, ls, summary, manifest, setup-report, command-graph, tool-pool, bootstrap-graph, parity-audit, flush-transcript, commands, tools, route, bootstrap, turn-loop, load-session, exec-command, exec-tool, show-command, show-tool" }),
 path: Type.Optional(Type.String({ description: "Absolute or workspace-relative path" })),
 command: Type.Optional(Type.String({ description: "Shell command for action=bash" })),
 cwd: Type.Optional(Type.String({ description: "Working directory for action=bash or action=glob" })),
 prompt: Type.Optional(Type.String({ description: "Prompt payload for action=route, action=bootstrap, action=turn-loop, action=exec-command, or action=flush-transcript" })),
 name: Type.Optional(Type.String({ description: "Exact command/tool name for action=show-command, action=show-tool, action=exec-command, or action=exec-tool" })),
 payload: Type.Optional(Type.String({ description: "Payload string for action=exec-tool" })),
 session_id: Type.Optional(Type.String({ description: "Session id for action=load-session" })),
 query: Type.Optional(Type.String({ description: "Query filter for action=commands or action=tools" })),
 limit: Type.Optional(Type.Number({ description: "Optional result limit for action=commands, action=tools, action=route, action=bootstrap, or action=turn-loop" })),
 max_turns: Type.Optional(Type.Number({ description: "Maximum turns for action=turn-loop" })),
 structured_output: Type.Optional(Type.Boolean({ description: "Enable structured output for action=turn-loop" })),
 start_line: Type.Optional(Type.Number({ description: "Start line (1-indexed) for action=read" })),
 end_line: Type.Optional(Type.Number({ description: "End line (1-indexed, inclusive) for action=read" })),
 old_string: Type.Optional(Type.String({ description: "Exact string to replace for action=edit" })),
 new_string: Type.Optional(Type.String({ description: "Replacement string for action=edit" })),
 pattern: Type.Optional(Type.String({ description: "Regex for action=grep or glob pattern for action=glob" })),
 include: Type.Optional(Type.String({ description: "File glob filter for action=grep, e.g. *.ts" })),
 simple_mode: Type.Optional(Type.Boolean({ description: "Use simple-mode for action=tools" })),
 no_mcp: Type.Optional(Type.Boolean({ description: "Disable MCP tools for action=tools" })),
 no_plugin_commands: Type.Optional(Type.Boolean({ description: "Exclude plugin commands for action=commands" })),
 no_skill_commands: Type.Optional(Type.Boolean({ description: "Exclude skill commands for action=commands" })),
 }),
 async execute(_id, params) {
 const action = params.action.trim().toLowerCase();

 switch (action) {
 case "bash": {
 const workspaceRoot = getNormalizedWorkspaceRoot(config);
 assertBashAllowed(config);
 const cwd = resolvePath(params.cwd ?? getWorkspaceRoot(config), config);
 await assertDirectory(cwd);
 const result = await runBash(requireString(params.command, "command"), cwd);
 return textResult(result, { tool: "claw_bash", action, cwd, workspaceRoot, allowBash: true });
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
 case "summary": {
  const result = await runClawCodeCli(["summary"], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config) });
 }
 case "manifest": {
  const result = await runClawCodeCli(["manifest"], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config) });
 }
 case "setup-report": {
  const result = await runClawCodeCli(["setup-report"], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config) });
 }
 case "command-graph": {
  const result = await runClawCodeCli(["command-graph"], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config) });
 }
 case "tool-pool": {
  const result = await runClawCodeCli(["tool-pool"], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config) });
 }
 case "bootstrap-graph": {
  const result = await runClawCodeCli(["bootstrap-graph"], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config) });
 }
 case "parity-audit": {
  const result = await runClawCodeCli(["parity-audit"], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config) });
 }
 case "flush-transcript": {
  const result = await runClawCodeCli(["flush-transcript", requireString(params.prompt, "prompt")], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config) });
 }
 case "commands": {
  const args = ["commands"];
  if (params.limit !== undefined) {
   args.push("--limit", String(Math.trunc(params.limit)));
  }
  if (params.query) {
   args.push("--query", params.query);
  }
  if (params.no_plugin_commands) {
   args.push("--no-plugin-commands");
  }
  if (params.no_skill_commands) {
   args.push("--no-skill-commands");
  }
  const result = await runClawCodeCli(args, config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config), query: params.query ?? null });
 }
 case "tools": {
  const args = ["tools"];
  if (params.limit !== undefined) {
   args.push("--limit", String(Math.trunc(params.limit)));
  }
  if (params.query) {
   args.push("--query", params.query);
  }
  if (params.simple_mode) {
   args.push("--simple-mode");
  }
  if (params.no_mcp) {
   args.push("--no-mcp");
  }
  const result = await runClawCodeCli(args, config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config), query: params.query ?? null });
 }
 case "route": {
  const args = ["route", requireString(params.prompt, "prompt")];
  if (params.limit !== undefined) {
   args.push("--limit", String(Math.trunc(params.limit)));
  }
  const result = await runClawCodeCli(args, config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config), limit: params.limit ?? null });
 }
 case "bootstrap": {
  const args = ["bootstrap", requireString(params.prompt, "prompt")];
  if (params.limit !== undefined) {
   args.push("--limit", String(Math.trunc(params.limit)));
  }
  const result = await runClawCodeCli(args, config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config), limit: params.limit ?? null });
 }
 case "turn-loop": {
  const args = ["turn-loop", requireString(params.prompt, "prompt")];
  if (params.limit !== undefined) {
   args.push("--limit", String(Math.trunc(params.limit)));
  }
  if (params.max_turns !== undefined) {
   args.push("--max-turns", String(Math.trunc(params.max_turns)));
  }
  if (params.structured_output) {
   args.push("--structured-output");
  }
  const result = await runClawCodeCli(args, config);
  return textResult(result, {
   action,
   clawCodeRoot: getClawCodeRoot(config),
   limit: params.limit ?? null,
   maxTurns: params.max_turns ?? null,
   structuredOutput: params.structured_output ?? false,
  });
 }
 case "load-session": {
  const sessionId = requireString(params.session_id, "session_id");
  const result = await runClawCodeCli(["load-session", sessionId], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config), sessionId });
 }
 case "exec-command": {
  const commandName = requireString(params.name, "name");
  const prompt = requireString(params.prompt, "prompt");
  const result = await runClawCodeCli(["exec-command", commandName, prompt], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config), name: commandName });
 }
 case "exec-tool": {
  const toolName = requireString(params.name, "name");
  const payload = requireString(params.payload, "payload");
  const result = await runClawCodeCli(["exec-tool", toolName, payload], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config), name: toolName });
 }
 case "show-command": {
  const result = await runClawCodeCli(["show-command", requireString(params.name, "name")], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config), name: params.name });
 }
 case "show-tool": {
  const result = await runClawCodeCli(["show-tool", requireString(params.name, "name")], config);
  return textResult(result, { action, clawCodeRoot: getClawCodeRoot(config), name: params.name });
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
 const workspaceRoot = getNormalizedWorkspaceRoot(config);
 assertBashAllowed(config);
 const cwd = resolvePath(params.cwd ?? getWorkspaceRoot(config), config);
 await assertDirectory(cwd);
 const result = await runBash(params.command, cwd);
 return textResult(result, { tool: "BashTool", cwd, workspaceRoot, allowBash: true });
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
