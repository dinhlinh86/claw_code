import { Type } from "@sinclair/typebox";
import { assertBashAllowed, getBashExecutionDetails, runBash } from "./bash.js";
import { runBridgeCli } from "./bridge-cli.js";
import { buildCapabilitiesReport } from "./capabilities.js";
import { getClawCodeRoot, getResolvedWorkspaceRoot, getWorkspaceRoot, type PluginConfig } from "./config.js";
import { buildDoctorReport, buildOverviewReport } from "./daily-surface.js";
import { readFileRange, replaceExact } from "./file-tools.js";
import { ValidationError } from "./errors.js";
import { buildHealthReport } from "./health.js";
import { textResult } from "./result.js";
import { buildReviewReport, buildSearchReport } from "./search-review.js";
import { runGlob, runGrep, runLs } from "./search-tools.js";
import { buildLatestSessionReport, buildSessionsReport, buildShowSessionReport, validateSessionId } from "./session-store.js";
import { buildVerifyReport } from "./verify.js";
import { buildVisualizeReport } from "./visualize.js";
import {
  resolveExistingDirectoryPath,
  resolveExistingFilePath,
  resolveExistingWorkspacePath,
} from "./workspace-paths.js";

export const unifiedActionParameters = Type.Object({
  action: Type.String({
    description:
      "One of: health, doctor, overview, capabilities, search, review, sessions, show-session, latest-session, verify, visualize, bash, read, edit, glob, grep, ls, summary, manifest, setup-report, command-graph, tool-pool, bootstrap-graph, parity-audit, flush-transcript, commands, tools, route, bootstrap, turn-loop, load-session, exec-command, exec-tool, show-command, show-tool",
  }),
  path: Type.Optional(Type.String({ description: "Absolute or workspace-relative path" })),
  command: Type.Optional(Type.String({ description: "Shell command for action=bash" })),
  cwd: Type.Optional(Type.String({ description: "Working directory for action=bash or action=glob" })),
  prompt: Type.Optional(
    Type.String({ description: "Prompt payload for action=route, action=bootstrap, action=turn-loop, action=exec-command, action=flush-transcript, or action=review" }),
  ),
  name: Type.Optional(
    Type.String({ description: "Exact command/tool name for action=show-command, action=show-tool, action=exec-command, or action=exec-tool" }),
  ),
  payload: Type.Optional(Type.String({ description: "Payload string for action=exec-tool" })),
  session_id: Type.Optional(Type.String({ description: "Session id for action=load-session or action=show-session" })),
  query: Type.Optional(Type.String({ description: "Query filter for action=commands, action=tools, or action=search" })),
  limit: Type.Optional(
    Type.Number({ description: "Optional result limit for action=commands, action=tools, action=route, action=bootstrap, action=turn-loop, action=search, or action=sessions" }),
  ),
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
});

export type UnifiedActionParams = {
  action: string;
  path?: string;
  command?: string;
  cwd?: string;
  prompt?: string;
  name?: string;
  payload?: string;
  session_id?: string;
  query?: string;
  limit?: number;
  max_turns?: number;
  structured_output?: boolean;
  start_line?: number;
  end_line?: number;
  old_string?: string;
  new_string?: string;
  pattern?: string;
  include?: string;
  simple_mode?: boolean;
  no_mcp?: boolean;
  no_plugin_commands?: boolean;
  no_skill_commands?: boolean;
};

type ActionHandler = (params: UnifiedActionParams) => Promise<ReturnType<typeof textResult>>;

function requireString(value: string | undefined, field: string): string {
  if (!value) {
    throw new ValidationError(`Missing required field: ${field}`);
  }
  return value;
}

function pushLimitArg(args: string[], limit?: number): void {
  if (limit !== undefined) {
    args.push("--limit", String(Math.trunc(limit)));
  }
}

function bridgeTextResult(action: string, text: string, config?: PluginConfig, extra: Record<string, unknown> = {}) {
  return textResult(text, { action, clawCodeRoot: getClawCodeRoot(config), ...extra });
}

export function createActionRegistry(config?: PluginConfig): Record<string, ActionHandler> {
  return {
    health: async () => {
      const report = await buildHealthReport(config);
      return textResult(report, {
        action: "health",
        workspaceRoot: getResolvedWorkspaceRoot(config),
        clawCodeRoot: getClawCodeRoot(config),
      });
    },
    doctor: async () =>
      textResult(await buildDoctorReport(config), {
        action: "doctor",
        workspaceRoot: getResolvedWorkspaceRoot(config),
        clawCodeRoot: getClawCodeRoot(config),
      }),
    overview: async () =>
      textResult(await buildOverviewReport(config), {
        action: "overview",
        workspaceRoot: getResolvedWorkspaceRoot(config),
        clawCodeRoot: getClawCodeRoot(config),
      }),
    capabilities: async () =>
      textResult(await buildCapabilitiesReport(config), {
        action: "capabilities",
        workspaceRoot: getResolvedWorkspaceRoot(config),
        clawCodeRoot: getClawCodeRoot(config),
      }),
    search: async (params) =>
      textResult(await buildSearchReport(requireString(params.query, "query"), config, params.limit ? Math.trunc(params.limit) : 6), {
        action: "search",
        query: params.query ?? null,
      }),
    review: async (params) =>
      textResult(await buildReviewReport(requireString(params.prompt, "prompt"), config, params.limit ? Math.trunc(params.limit) : 3), {
        action: "review",
        prompt: params.prompt ?? null,
      }),
    sessions: async (params) =>
      textResult(await buildSessionsReport(config, params.limit ? Math.trunc(params.limit) : 10), {
        action: "sessions",
        clawCodeRoot: getClawCodeRoot(config),
      }),
    "show-session": async (params) =>
      textResult(await buildShowSessionReport(requireString(params.session_id, "session_id"), config), {
        action: "show-session",
        clawCodeRoot: getClawCodeRoot(config),
        sessionId: params.session_id ?? null,
      }),
    "latest-session": async () =>
      textResult(await buildLatestSessionReport(config), {
        action: "latest-session",
        clawCodeRoot: getClawCodeRoot(config),
      }),
    verify: async () =>
      textResult(await buildVerifyReport(config), {
        action: "verify",
        workspaceRoot: getResolvedWorkspaceRoot(config),
        clawCodeRoot: getClawCodeRoot(config),
      }),
    visualize: async () =>
      textResult(await buildVisualizeReport(config), {
        action: "visualize",
        workspaceRoot: getResolvedWorkspaceRoot(config),
        clawCodeRoot: getClawCodeRoot(config),
      }),
    bash: async (params) => {
      assertBashAllowed(config);
      const cwd = await resolveExistingDirectoryPath(params.cwd ?? getWorkspaceRoot(config), config);
      const command = requireString(params.command, "command");
      const result = await runBash(command, cwd);
      return textResult(result, { tool: "claw_bash", action: "bash", ...getBashExecutionDetails(command, cwd, config) });
    },
    read: async (params) => {
      const filePath = await resolveExistingFilePath(requireString(params.path, "path"), config);
      const result = await readFileRange(filePath, params.start_line, params.end_line);
      return textResult(result, { tool: "claw_file_read", action: "read", path: filePath });
    },
    edit: async (params) => {
      const filePath = await resolveExistingFilePath(requireString(params.path, "path"), config);
      await replaceExact(filePath, requireString(params.old_string, "old_string"), requireString(params.new_string, "new_string"));
      return textResult("OK", { tool: "claw_file_edit", action: "edit", path: filePath });
    },
    glob: async (params) => {
      const cwd = await resolveExistingDirectoryPath(params.cwd ?? getWorkspaceRoot(config), config);
      const result = await runGlob(requireString(params.pattern, "pattern"), cwd);
      return textResult(result, { tool: "claw_glob", action: "glob", cwd, pattern: params.pattern ?? null });
    },
    grep: async (params) => {
      const targetPath = await resolveExistingWorkspacePath(params.path ?? getWorkspaceRoot(config), config);
      const result = await runGrep(requireString(params.pattern, "pattern"), targetPath, params.include);
      return textResult(result, { tool: "claw_grep", action: "grep", path: targetPath, include: params.include ?? null });
    },
    ls: async (params) => {
      const targetPath = await resolveExistingDirectoryPath(requireString(params.path, "path"), config);
      const result = await runLs(targetPath);
      return textResult(result, { tool: "claw_ls", action: "ls", path: targetPath });
    },
    summary: async () => bridgeTextResult("summary", await runBridgeCli(["summary"], config), config),
    manifest: async () => bridgeTextResult("manifest", await runBridgeCli(["manifest"], config), config),
    "setup-report": async () => bridgeTextResult("setup-report", await runBridgeCli(["setup-report"], config), config),
    "command-graph": async () => bridgeTextResult("command-graph", await runBridgeCli(["command-graph"], config), config),
    "tool-pool": async () => bridgeTextResult("tool-pool", await runBridgeCli(["tool-pool"], config), config),
    "bootstrap-graph": async () => bridgeTextResult("bootstrap-graph", await runBridgeCli(["bootstrap-graph"], config), config),
    "parity-audit": async () => bridgeTextResult("parity-audit", await runBridgeCli(["parity-audit"], config), config),
    "flush-transcript": async (params) =>
      bridgeTextResult(
        "flush-transcript",
        await runBridgeCli(["flush-transcript", requireString(params.prompt, "prompt")], config),
        config,
      ),
    commands: async (params) => {
      const args = ["commands"];
      pushLimitArg(args, params.limit);
      if (params.query) {
        args.push("--query", params.query);
      }
      if (params.no_plugin_commands) {
        args.push("--no-plugin-commands");
      }
      if (params.no_skill_commands) {
        args.push("--no-skill-commands");
      }
      return bridgeTextResult("commands", await runBridgeCli(args, config), config, { query: params.query ?? null });
    },
    tools: async (params) => {
      const args = ["tools"];
      pushLimitArg(args, params.limit);
      if (params.query) {
        args.push("--query", params.query);
      }
      if (params.simple_mode) {
        args.push("--simple-mode");
      }
      if (params.no_mcp) {
        args.push("--no-mcp");
      }
      return bridgeTextResult("tools", await runBridgeCli(args, config), config, { query: params.query ?? null });
    },
    route: async (params) => {
      const args = ["route", requireString(params.prompt, "prompt")];
      pushLimitArg(args, params.limit);
      return bridgeTextResult("route", await runBridgeCli(args, config), config, { limit: params.limit ?? null });
    },
    bootstrap: async (params) => {
      const args = ["bootstrap", requireString(params.prompt, "prompt")];
      pushLimitArg(args, params.limit);
      return bridgeTextResult("bootstrap", await runBridgeCli(args, config), config, { limit: params.limit ?? null });
    },
    "turn-loop": async (params) => {
      const args = ["turn-loop", requireString(params.prompt, "prompt")];
      pushLimitArg(args, params.limit);
      if (params.max_turns !== undefined) {
        args.push("--max-turns", String(Math.trunc(params.max_turns)));
      }
      if (params.structured_output) {
        args.push("--structured-output");
      }
      return bridgeTextResult("turn-loop", await runBridgeCli(args, config), config, {
        limit: params.limit ?? null,
        maxTurns: params.max_turns ?? null,
        structuredOutput: params.structured_output ?? false,
      });
    },
    "load-session": async (params) => {
      const sessionId = validateSessionId(requireString(params.session_id, "session_id"));
      return bridgeTextResult("load-session", await runBridgeCli(["load-session", sessionId], config), config, {
        sessionId,
      });
    },
    "exec-command": async (params) => {
      const commandName = requireString(params.name, "name");
      const prompt = requireString(params.prompt, "prompt");
      return bridgeTextResult(
        "exec-command",
        await runBridgeCli(["exec-command", commandName, prompt], config),
        config,
        { name: commandName },
      );
    },
    "exec-tool": async (params) => {
      const toolName = requireString(params.name, "name");
      const payload = requireString(params.payload, "payload");
      return bridgeTextResult("exec-tool", await runBridgeCli(["exec-tool", toolName, payload], config), config, {
        name: toolName,
      });
    },
    "show-command": async (params) => {
      const commandName = requireString(params.name, "name");
      return bridgeTextResult("show-command", await runBridgeCli(["show-command", commandName], config), config, {
        name: commandName,
      });
    },
    "show-tool": async (params) => {
      const toolName = requireString(params.name, "name");
      return bridgeTextResult("show-tool", await runBridgeCli(["show-tool", toolName], config), config, {
        name: toolName,
      });
    },
  };
}

export async function executeUnifiedAction(params: UnifiedActionParams, config?: PluginConfig) {
  const action = params.action.trim().toLowerCase();
  const registry = createActionRegistry(config);
  const handler = registry[action];
  if (!handler) {
    throw new ValidationError(`Unsupported action: ${params.action}`);
  }
  return handler(params);
}
