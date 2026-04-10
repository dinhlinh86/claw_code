import path from "node:path";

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

export function getWorkspaceRoot(config?: PluginConfig): string {
  return config?.workspaceRoot || DEFAULT_WORKSPACE_ROOT;
}

export function getResolvedWorkspaceRoot(config?: PluginConfig): string {
  return path.resolve(getWorkspaceRoot(config));
}

export function getClawCodeRoot(config?: PluginConfig): string {
  return config?.clawCodeRoot || process.env.CLAW_CODE_ROOT || DEFAULT_CLAW_CODE_ROOT;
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
