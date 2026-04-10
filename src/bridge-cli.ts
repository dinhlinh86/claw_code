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
