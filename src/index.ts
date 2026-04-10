import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { executeUnifiedAction, unifiedActionParameters } from "./action-registry.js";
import { registerCompatibilityTools } from "./compat-tools.js";
import type { PluginConfig } from "./config.js";

export default definePluginEntry({
  id: "claw-code",
  name: "Claw Code",
  description: "OpenClaw-native bridge plugin with daily surface actions, health checks, session visibility, and compatibility tools",
  register(api) {
    const config = (api.pluginConfig ?? {}) as PluginConfig;

    api.registerTool({
      name: "claw_code",
      label: "Claw Code",
      description:
        "Unified claw-code tool. Daily actions: doctor, overview, capabilities, search, review, sessions, latest-session, health. Workspace actions: read, grep, ls, edit, glob, bash. Deep bridge actions: summary, manifest, setup-report, command-graph, tool-pool, bootstrap-graph, parity-audit, flush-transcript, turn-loop, load-session, exec-command, exec-tool. Maintainer actions: commands, tools, show-command, show-tool, verify, visualize.",
      parameters: unifiedActionParameters,
      async execute(_id, params) {
        return executeUnifiedAction(params, config);
      },
    });

    registerCompatibilityTools(api, config);
  },
});
