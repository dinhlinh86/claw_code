import { runBridgeCli } from "./bridge-cli.js";
import { buildCapabilitySnapshot, getRecommendedNextActions } from "./capabilities.js";
import { getClawCodeRoot, getPython, getResolvedWorkspaceRoot, isBashAllowed, type PluginConfig } from "./config.js";
import { listTopLevelEntries } from "./workspace-scan.js";
import { getWorkspaceDirectoryStatus } from "./workspace-paths.js";

function snippet(text: string, lines = 4): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter(Boolean)
    .slice(0, lines);
}

export async function buildDoctorReport(config?: PluginConfig): Promise<string> {
  const workspace = await getWorkspaceDirectoryStatus(config);
  const snapshot = await buildCapabilitySnapshot(config);

  const recommendations = [] as string[];
  if (!workspace.ok) {
    recommendations.push("Fix workspaceRoot before running daily actions.");
  }
  if (!snapshot.bridge.ok) {
    recommendations.push("Check clawCodeRoot, Python path, and compatible bridge commands.");
  }
  recommendations.push("Use action=overview to see the daily surface and current bridge state.");
  recommendations.push("Use action=search query=... to locate files, commands, and tools quickly.");
  recommendations.push("Use action=review prompt=... to start a technical review flow.");

  return [
    "# Claw Code Doctor",
    "",
    "## Status",
    `- workspace: ${workspace.ok ? "ok" : "error"}`,
    `- bridge: ${snapshot.bridge.ok ? "ok" : "degraded"}`,
    `- bridge protocol: ${snapshot.bridge.protocolVersion ?? "unknown"} (supported: 1)`,
    `- sessions: ${snapshot.sessionStore.count}`,
    `- bash: ${isBashAllowed(config) ? "enabled" : "disabled"}`,
    "",
    "## Config",
    `- workspaceRoot: ${getResolvedWorkspaceRoot(config)}`,
    `- clawCodeRoot: ${getClawCodeRoot(config)}`,
    `- pythonPath: ${getPython(config)}`,
    "",
    "## Recommendations",
    ...recommendations.map((item) => `- ${item}`),
  ].join("\n");
}

export async function buildOverviewReport(config?: PluginConfig): Promise<string> {
  const workspace = await getWorkspaceDirectoryStatus(config);
  const snapshot = await buildCapabilitySnapshot(config);
  const topEntries = workspace.ok ? await listTopLevelEntries(workspace.canonical ?? workspace.resolved, 8) : [];

  let bridgeSummaryLines = ["- unavailable"];
  if (snapshot.bridge.ok) {
    try {
      const summary = await runBridgeCli(["summary"], config);
      bridgeSummaryLines = snippet(summary, 4).map((line) => `- ${line}`);
    } catch {
      bridgeSummaryLines = ["- unavailable"];
    }
  }

  return [
    "# Claw Code Overview",
    "",
    "## Quick status",
    `- workspace: ${workspace.ok ? "ok" : "error"}`,
    `- bridge: ${snapshot.bridge.ok ? "ok" : "degraded"}`,
    `- session store: ${snapshot.sessionStore.count} item(s)` ,
    `- bash: ${isBashAllowed(config) ? "enabled" : "disabled"}`,
    "",
    "## Workspace top level",
    ...(topEntries.length > 0 ? topEntries.map((entry) => `- ${entry}`) : ["- unavailable"]),
    "",
    "## Bridge summary",
    ...bridgeSummaryLines,
    "",
    "## Daily actions",
    "- doctor",
    "- overview",
    "- capabilities",
    "- search",
    "- review",
    "- sessions",
    "- latest-session",
    "",
    "## Suggested next actions",
    ...getRecommendedNextActions(snapshot).map((item) => `- ${item}`),
  ].join("\n");
}
