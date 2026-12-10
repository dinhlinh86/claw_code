import path from "node:path";
import { promises as fs } from "node:fs";
import { getPython, getResolvedClawCodeRoot, type PluginConfig } from "./config.js";
import { BridgeCompatibilityError, ValidationError } from "./errors.js";
import { runCommand } from "./process-utils.js";

export async function getVerifiedClawCodeRoot(config?: PluginConfig): Promise<string> {
  const clawCodeRoot = getResolvedClawCodeRoot(config);
  const stat = await fs.stat(clawCodeRoot).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new ValidationError(`Not a directory: ${clawCodeRoot}`);
  }
  const mainPy = path.join(clawCodeRoot, "src", "main.py");
  const mainStat = await fs.stat(mainPy).catch(() => null);
  if (!mainStat || !mainStat.isFile()) {
    throw new BridgeCompatibilityError(`Compatible claw-code workspace missing src/main.py: ${mainPy}`);
  }
  return clawCodeRoot;
}

export async function runBridgeCli(args: string[], config?: PluginConfig): Promise<string> {
  const clawCodeRoot = await getVerifiedClawCodeRoot(config);
  return runCommand(getPython(config), ["-m", "src.main", ...args], {
    cwd: clawCodeRoot,
    timeout: 30000,
    maxBuffer: 10 * 1024 * 1024,
  });
}

export async function probeBridgeCommand(
  args: string[],
  config?: PluginConfig,
): Promise<{ ok: boolean; message: string }> {
  try {
    const output = await runBridgeCli(args, config);
    return { ok: true, message: output };
  } catch (err) {
    const error = err as Error;
    return { ok: false, message: error.message };
  }
}

export type BridgeJsonEnvelope<T = unknown> = { protocol_version: number; ok: boolean; data?: T; error?: { code: string; message: string } };

export async function runBridgeJson<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {},
  config?: PluginConfig,
): Promise<BridgeJsonEnvelope<T>> {
  const output = await runBridgeCli(["json-bridge", JSON.stringify({ protocol_version: 1, action, payload })], config);
  let envelope: unknown;
  try { envelope = JSON.parse(output); } catch {
    throw new BridgeCompatibilityError("JSON bridge returned malformed JSON");
  }
  const value = envelope as Partial<BridgeJsonEnvelope<T>>;
  if (value.protocol_version !== 1 || typeof value.ok !== "boolean") {
    throw new BridgeCompatibilityError("JSON bridge returned an unsupported or invalid envelope");
  }
  return value as BridgeJsonEnvelope<T>;
}
