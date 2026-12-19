import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

export type PluginConfig = {
  workspaceRoot?: string;
  clawCodeRoot?: string;
  pythonPath?: string;
  allowBash?: boolean;
  enableAllTools?: boolean;
};

const HOME = process.env.HOME ?? "/root";
const DEFAULT_WORKSPACE_ROOT = path.join(HOME, ".openclaw", "workspace");
const DEFAULT_CLAW_CODE_ROOT = path.join(HOME, ".config", "openclaw", ".staging", "claw-code");
const INSTALLED_PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function isBridgeRoot(candidate: string): boolean {
  return fs.existsSync(path.join(candidate, "src", "main.py"));
}

export function getWorkspaceRoot(config?: PluginConfig): string {
  return config?.workspaceRoot || DEFAULT_WORKSPACE_ROOT;
}

export function getResolvedWorkspaceRoot(config?: PluginConfig): string {
  return path.resolve(getWorkspaceRoot(config));
}

export function getClawCodeRoot(config?: PluginConfig): string {
  const configured = config?.clawCodeRoot || process.env.CLAW_CODE_ROOT;
  if (configured) return configured;

  // Prefer the bridge bundled with the installed plugin, then support the
  // staging location used by older deployments.
  const bundled = path.join(INSTALLED_PLUGIN_ROOT, "bridge");
  if (isBridgeRoot(bundled)) return bundled;
  return DEFAULT_CLAW_CODE_ROOT;
}

export function getResolvedClawCodeRoot(config?: PluginConfig): string {
  return path.resolve(getClawCodeRoot(config));
}

export function getPython(config?: PluginConfig): string {
  return config?.pythonPath || process.env.CLAW_PYTHON || "python3";
}

export function isBashAllowed(config?: PluginConfig): boolean {
  return config?.allowBash === true;
}
