import { getResolvedWorkspaceRoot, isBashAllowed, type PluginConfig } from "./config.js";
import { BashDisabledError } from "./errors.js";
import { runCommand } from "./process-utils.js";

export function assertBashAllowed(config?: PluginConfig): void {
  if (!isBashAllowed(config)) {
    throw new BashDisabledError(
      "Bash is disabled for claw-code. Set plugins.entries.claw-code.config.allowBash=true to enable it.",
    );
  }
}

export function classifyBashCommand(command: string): "read" | "write" | "unknown" {
  const normalized = command.trim().toLowerCase();
  if (
    /(rm|mv|cp|touch|mkdir|rmdir|chmod|chown|git add|git commit|git reset|git restore|git clean|npm install|pnpm add|yarn add|pip install|tee |>>|>|sed -i|perl -i)/.test(
      normalized,
    )
  ) {
    return "write";
  }
  if (/(ls|pwd|git status|git diff|grep |rg |wc |stat |python -m pytest --collect-only)/.test(normalized)) {
    return "read";
  }
  return "unknown";
}

export async function runBash(command: string, cwd: string): Promise<string> {
  return runCommand("bash", ["-lc", command], { cwd, timeout: 30000, maxBuffer: 10 * 1024 * 1024 });
}

export function getBashExecutionDetails(command: string, cwd: string, config?: PluginConfig): Record<string, unknown> {
  return {
    cwd,
    workspaceRoot: getResolvedWorkspaceRoot(config),
    allowBash: true,
    commandClassification: classifyBashCommand(command),
  };
}
