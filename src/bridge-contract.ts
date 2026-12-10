import { getPython, getResolvedClawCodeRoot, type PluginConfig } from "./config.js";
import { getVerifiedClawCodeRoot, probeBridgeCommand } from "./bridge-cli.js";

export type BridgeCommandCheck = {
  name: string;
  required: boolean;
  args: string[];
  ok: boolean;
  message: string;
};

export const SUPPORTED_BRIDGE_PROTOCOL_VERSION = 1;

export type BridgeProbeReport = {
  ok: boolean;
  configuredRoot: string;
  verifiedRoot?: string;
  pythonPath: string;
  protocolVersion?: number;
  checks: BridgeCommandCheck[];
  discoveredCommands: string[];
  discoveredTools: string[];
  message?: string;
};

const REQUIRED_CHECKS: Array<{ name: string; args: string[] }> = [
  { name: "protocol-version", args: ["protocol-version"] },
  { name: "summary", args: ["summary"] },
];
const OPTIONAL_CHECKS: Array<{ name: string; args: string[] }> = [
  { name: "manifest", args: ["manifest"] },
  { name: "commands", args: ["commands"] },
  { name: "tools", args: ["tools"] },
];

function parseBulletInventory(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("- "))
    .map((line) => line.slice(2).trim())
    .filter(Boolean);
}

export async function probeBridgeWorkspace(config?: PluginConfig): Promise<BridgeProbeReport> {
  const configuredRoot = getResolvedClawCodeRoot(config);
  const pythonPath = getPython(config);

  try {
    const verifiedRoot = await getVerifiedClawCodeRoot(config);
    const requiredChecks = await Promise.all(
      REQUIRED_CHECKS.map(async (check) => {
        const result = await probeBridgeCommand(check.args, config);
        return { ...check, required: true, ok: result.ok, message: result.message };
      }),
    );
    const optionalChecks = await Promise.all(
      OPTIONAL_CHECKS.map(async (check) => {
        const result = await probeBridgeCommand(check.args, config);
        return { ...check, required: false, ok: result.ok, message: result.message };
      }),
    );
    const checks = [...requiredChecks, ...optionalChecks];
    const protocolCheck = requiredChecks.find((check) => check.name === "protocol-version");
    let protocolVersion: number | undefined;
    if (protocolCheck?.ok) {
      try {
        const value = JSON.parse(protocolCheck.message) as { protocol_version?: unknown };
        if (typeof value.protocol_version === "number" && Number.isInteger(value.protocol_version)) {
          protocolVersion = value.protocol_version;
        } else {
          protocolCheck.ok = false;
          protocolCheck.message = "Bridge protocol response is missing an integer protocol_version";
        }
      } catch {
        protocolCheck.ok = false;
        protocolCheck.message = "Bridge protocol response is not valid JSON";
      }
      if (protocolVersion !== undefined && protocolVersion !== SUPPORTED_BRIDGE_PROTOCOL_VERSION) {
        protocolCheck.ok = false;
        protocolCheck.message = `Unsupported bridge protocol ${protocolVersion}; expected ${SUPPORTED_BRIDGE_PROTOCOL_VERSION}`;
      }
    }
    const ok = requiredChecks.every((check) => check.ok);
    const commandInventory = optionalChecks.find((check) => check.name === "commands" && check.ok)?.message ?? "";
    const toolInventory = optionalChecks.find((check) => check.name === "tools" && check.ok)?.message ?? "";

    return {
      ok,
      configuredRoot,
      verifiedRoot,
      pythonPath,
      protocolVersion,
      checks,
      discoveredCommands: parseBulletInventory(commandInventory),
      discoveredTools: parseBulletInventory(toolInventory),
      message: ok ? "Bridge contract satisfied for required checks" : "One or more required bridge checks failed",
    };
  } catch (err) {
    const error = err as Error;
    return {
      ok: false,
      configuredRoot,
      pythonPath,
      checks: [],
      discoveredCommands: [],
      discoveredTools: [],
      message: error.message,
    };
  }
}
