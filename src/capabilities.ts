import { isBashAllowed, type PluginConfig } from "./config.js";
import { probeBridgeWorkspace, type BridgeProbeReport } from "./bridge-contract.js";
import { getSessionStoreStatus, type SessionStoreStatus } from "./session-store.js";

type CapabilityStatus = {
  name: string;
  status: "available" | "disabled" | "degraded" | "unavailable";
  note?: string;
};

export type CapabilitySnapshot = {
  bridge: BridgeProbeReport;
  sessionStore: SessionStoreStatus;
  dailyActions: CapabilityStatus[];
  localActions: CapabilityStatus[];
  sessionActions: CapabilityStatus[];
  bridgeActions: CapabilityStatus[];
  discoveredTools: string[];
};

const BRIDGE_ACTIONS = [
  "summary",
  "manifest",
  "setup-report",
  "command-graph",
  "tool-pool",
  "bootstrap-graph",
  "parity-audit",
  "commands",
  "tools",
  "route",
  "bootstrap",
  "turn-loop",
  "load-session",
  "exec-command",
  "exec-tool",
  "show-command",
  "show-tool",
  "flush-transcript",
];

function buildBridgeActionStatuses(bridge: BridgeProbeReport): CapabilityStatus[] {
  const discovered = new Set(bridge.discoveredCommands);
  const hasInventory = discovered.size > 0;

  return BRIDGE_ACTIONS.map((name) => {
    if (!bridge.ok && !hasInventory) {
      return { name, status: "degraded", note: bridge.message };
    }
    if (hasInventory) {
      return {
        name,
        status: discovered.has(name) ? "available" : "unavailable",
      };
    }
    return { name, status: bridge.ok ? "available" : "degraded", note: bridge.message };
  });
}

function renderSection(title: string, items: CapabilityStatus[]): string[] {
  const lines = [title];
  for (const item of items) {
    lines.push(`- ${item.name}: ${item.status}${item.note ? ` (${item.note})` : ""}`);
  }
  return lines;
}

export async function buildCapabilitySnapshot(config?: PluginConfig): Promise<CapabilitySnapshot> {
  const bridge = await probeBridgeWorkspace(config);
  const sessionStore = await getSessionStoreStatus(config);

  const dailyActions: CapabilityStatus[] = [
    { name: "doctor", status: "available" },
    { name: "overview", status: "available" },
    { name: "capabilities", status: "available" },
    { name: "search", status: "available" },
    { name: "review", status: "available" },
    { name: "health", status: "available" },
  ];

  const localActions: CapabilityStatus[] = [
    { name: "read", status: "available" },
    { name: "grep", status: "available" },
    { name: "ls", status: "available" },
    { name: "edit", status: "available" },
    { name: "glob", status: "available" },
    {
      name: "bash",
      status: isBashAllowed(config) ? "available" : "disabled",
      note: isBashAllowed(config) ? "allowBash=true" : "set allowBash=true to enable",
    },
  ];

  const sessionActions: CapabilityStatus[] = [
    {
      name: "sessions",
      status: sessionStore.ready ? "available" : "degraded",
      note: sessionStore.message,
    },
    {
      name: "show-session",
      status: sessionStore.ready ? "available" : "degraded",
      note: sessionStore.message,
    },
    {
      name: "latest-session",
      status: sessionStore.ready ? "available" : "degraded",
      note: sessionStore.message,
    },
  ];

  return {
    bridge,
    sessionStore,
    dailyActions,
    localActions,
    sessionActions,
    bridgeActions: buildBridgeActionStatuses(bridge),
    discoveredTools: bridge.discoveredTools,
  };
}

export function getRecommendedNextActions(snapshot: CapabilitySnapshot): string[] {
  const suggestions = ["overview", "search", "review"];
  if (!snapshot.bridge.ok) {
    suggestions.unshift("doctor");
  }
  if (snapshot.sessionStore.count > 0) {
    suggestions.push("latest-session");
  }
  return suggestions;
}

export async function buildCapabilitiesReport(config?: PluginConfig): Promise<string> {
  const snapshot = await buildCapabilitySnapshot(config);

  const lines = [
    "# Claw Code Capabilities",
    "",
    `- bridge status: ${snapshot.bridge.ok ? "ok" : "degraded"}`,
    `- discovered bridge commands: ${snapshot.bridge.discoveredCommands.length}`,
    `- discovered bridge tools: ${snapshot.discoveredTools.length}`,
    `- session store: ${snapshot.sessionStore.message}`,
    "",
    ...renderSection("## Daily actions", snapshot.dailyActions),
    "",
    ...renderSection("## Local workspace actions", snapshot.localActions),
    "",
    ...renderSection("## Session actions", snapshot.sessionActions),
    "",
    ...renderSection("## Bridge actions", snapshot.bridgeActions),
    "",
    "## Bridge command inventory",
    ...(snapshot.bridge.discoveredCommands.length > 0
      ? snapshot.bridge.discoveredCommands.map((name) => `- ${name}`)
      : ["- none discovered"]),
    "",
    "## Bridge tool inventory",
    ...(snapshot.discoveredTools.length > 0 ? snapshot.discoveredTools.map((name) => `- ${name}`) : ["- none discovered"]),
    "",
    "## Recommended next actions",
    ...getRecommendedNextActions(snapshot).map((name) => `- ${name}`),
  ];

  return lines.join("\n");
}
