import { buildCapabilitySnapshot } from "./capabilities.js";
import type { PluginConfig } from "./config.js";

export async function buildVisualizeReport(config?: PluginConfig): Promise<string> {
  const snapshot = await buildCapabilitySnapshot(config);

  const bridgeLines = snapshot.bridge.discoveredCommands.slice(0, 10).map((name, index, items) => {
    const branch = index === items.length - 1 ? "└─" : "├─";
    return `${branch} ${name}`;
  });

  const toolLines = snapshot.discoveredTools.slice(0, 8).map((name, index, items) => {
    const branch = index === items.length - 1 ? "└─" : "├─";
    return `${branch} ${name}`;
  });

  return [
    "# Claw Code Visualize",
    "",
    "claw_code",
    "├─ daily",
    "│  ├─ doctor",
    "│  ├─ overview",
    "│  ├─ capabilities",
    "│  ├─ search",
    "│  └─ review",
    "├─ workspace",
    "│  ├─ read",
    "│  ├─ grep",
    "│  ├─ ls",
    "│  ├─ edit",
    "│  ├─ glob",
    `│  └─ bash (${snapshot.localActions.find((item) => item.name === "bash")?.status ?? "unknown"})`,
    "├─ sessions",
    `│  ├─ sessions (${snapshot.sessionActions[0]?.status ?? "unknown"})`,
    `│  ├─ show-session (${snapshot.sessionActions[1]?.status ?? "unknown"})`,
    `│  └─ latest-session (${snapshot.sessionActions[2]?.status ?? "unknown"})`,
    `└─ bridge (${snapshot.bridge.ok ? "ok" : "degraded"})`,
    ...(bridgeLines.length > 0 ? bridgeLines.map((line) => `   ${line}`) : ["   └─ none discovered"]),
    "",
    "Bridge tools",
    ...(toolLines.length > 0 ? toolLines : ["└─ none discovered"]),
  ].join("\n");
}
