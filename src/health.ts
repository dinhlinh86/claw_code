import { getClawCodeRoot, getPython, getResolvedWorkspaceRoot, isBashAllowed, type PluginConfig } from "./config.js";
import { probeBridgeWorkspace } from "./bridge-contract.js";
import { getWorkspaceDirectoryStatus } from "./workspace-paths.js";

export async function buildHealthReport(config?: PluginConfig): Promise<string> {
  const workspace = await getWorkspaceDirectoryStatus(config);
  const bridge = await probeBridgeWorkspace(config);

  const lines = [
    "# Claw Code Health",
    "",
    "## Plugin",
    `- workspaceRoot: ${getResolvedWorkspaceRoot(config)}`,
    `- clawCodeRoot: ${getClawCodeRoot(config)}`,
    `- pythonPath: ${getPython(config)}`,
    `- bashAllowed: ${isBashAllowed(config)}`,
    "",
    "## Workspace",
    `- status: ${workspace.ok ? "ok" : "error"}`,
    `- resolved: ${workspace.resolved}`,
    `- canonical: ${workspace.canonical ?? "n/a"}`,
    `- message: ${workspace.message ?? "OK"}`,
    "",
    "## Bridge",
    `- status: ${bridge.ok ? "ok" : "degraded"}`,
    `- configuredRoot: ${bridge.configuredRoot}`,
    `- verifiedRoot: ${bridge.verifiedRoot ?? "n/a"}`,
    `- message: ${bridge.message ?? "OK"}`,
    "",
    "## Bridge checks",
  ];

  if (bridge.checks.length === 0) {
    lines.push("- none");
  } else {
    for (const check of bridge.checks) {
      lines.push(`- ${check.required ? "required" : "optional"} ${check.name}: ${check.ok ? "ok" : "error"}`);
    }
  }

  return lines.join("\n");
}
