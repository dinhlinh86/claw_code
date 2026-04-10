import { Type } from "@sinclair/typebox";
import { assertBashAllowed, getBashExecutionDetails, runBash } from "./bash.js";
import { readFileRange, replaceExact } from "./file-tools.js";
import { textResult } from "./result.js";
import { runGlob, runGrep, runLs } from "./search-tools.js";
import { getWorkspaceRoot, type PluginConfig } from "./config.js";
import {
  resolveExistingDirectoryPath,
  resolveExistingFilePath,
  resolveExistingWorkspacePath,
} from "./workspace-paths.js";

export function registerCompatibilityTools(api: any, config?: PluginConfig): void {
  api.registerTool({
    name: "claw_bash",
    label: "Claw Bash",
    description: "Run a bash command inside the workspace. Returns stdout.",
    parameters: Type.Object({
      command: Type.String({ description: "Shell command to run" }),
      cwd: Type.Optional(Type.String({ description: "Working directory (absolute or workspace-relative path)" })),
    }),
    async execute(_id: string, params: { command: string; cwd?: string }) {
      assertBashAllowed(config);
      const cwd = await resolveExistingDirectoryPath(params.cwd ?? getWorkspaceRoot(config), config);
      const result = await runBash(params.command, cwd);
      return textResult(result, { tool: "BashTool", ...getBashExecutionDetails(params.command, cwd, config) });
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
    async execute(_id: string, params: { path: string; start_line?: number; end_line?: number }) {
      const filePath = await resolveExistingFilePath(params.path, config);
      const result = await readFileRange(filePath, params.start_line, params.end_line);
      return textResult(result, { tool: "FileReadTool", path: filePath });
    },
  });

  api.registerTool(
    {
      name: "claw_file_edit",
      label: "Claw File Edit",
      description: "Edit a file by replacing a specific string with new content. The old_string must match exactly.",
      parameters: Type.Object({
        path: Type.String({ description: "Absolute or workspace-relative path to the file" }),
        old_string: Type.String({ description: "Exact string to replace" }),
        new_string: Type.String({ description: "Replacement string" }),
      }),
      async execute(_id: string, params: { path: string; old_string: string; new_string: string }) {
        const filePath = await resolveExistingFilePath(params.path, config);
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
      async execute(_id: string, params: { pattern: string; cwd?: string }) {
        const cwd = await resolveExistingDirectoryPath(params.cwd ?? getWorkspaceRoot(config), config);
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
      async execute(_id: string, params: { pattern: string; path?: string; include?: string }) {
        const targetPath = await resolveExistingWorkspacePath(params.path ?? getWorkspaceRoot(config), config);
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
      async execute(_id: string, params: { path: string }) {
        const targetPath = await resolveExistingDirectoryPath(params.path, config);
        const result = await runLs(targetPath);
        return textResult(result, { tool: "LsTool", path: targetPath });
      },
    },
    { optional: true },
  );
}
