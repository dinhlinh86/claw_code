import path from "node:path";
import { promises as fs } from "node:fs";
import { getResolvedWorkspaceRoot, type PluginConfig } from "./config.js";
import { ValidationError, WorkspaceBoundaryError } from "./errors.js";

export async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function assertInsideRoot(targetPath: string, rootPath: string): void {
  const relative = path.relative(rootPath, targetPath);
  const inside = relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
  if (!inside) {
    throw new WorkspaceBoundaryError(`Path escapes workspaceRoot: ${targetPath}`);
  }
}

async function getCanonicalWorkspaceRoot(config?: PluginConfig): Promise<string> {
  const resolvedRoot = getResolvedWorkspaceRoot(config);
  try {
    return await fs.realpath(resolvedRoot);
  } catch {
    return resolvedRoot;
  }
}

export function resolveWorkspaceCandidate(inputPath: string, config?: PluginConfig): string {
  const workspaceRoot = getResolvedWorkspaceRoot(config);
  const resolved = path.isAbsolute(inputPath) ? path.resolve(inputPath) : path.resolve(workspaceRoot, inputPath);
  assertInsideRoot(resolved, workspaceRoot);
  return resolved;
}

async function resolveExistingPath(
  inputPath: string,
  kind: "file" | "directory" | "any",
  config?: PluginConfig,
): Promise<string> {
  const candidate = resolveWorkspaceCandidate(inputPath, config);
  const stat = await fs.stat(candidate);
  if (kind === "file" && !stat.isFile()) {
    throw new ValidationError(`Not a file: ${candidate}`);
  }
  if (kind === "directory" && !stat.isDirectory()) {
    throw new ValidationError(`Not a directory: ${candidate}`);
  }
  const canonicalCandidate = await fs.realpath(candidate);
  const canonicalWorkspaceRoot = await getCanonicalWorkspaceRoot(config);
  assertInsideRoot(canonicalCandidate, canonicalWorkspaceRoot);
  return canonicalCandidate;
}

export async function resolveExistingFilePath(inputPath: string, config?: PluginConfig): Promise<string> {
  return resolveExistingPath(inputPath, "file", config);
}

export async function resolveExistingDirectoryPath(inputPath: string, config?: PluginConfig): Promise<string> {
  return resolveExistingPath(inputPath, "directory", config);
}

export async function resolveExistingWorkspacePath(inputPath: string, config?: PluginConfig): Promise<string> {
  return resolveExistingPath(inputPath, "any", config);
}

export async function getWorkspaceDirectoryStatus(config?: PluginConfig): Promise<{
  ok: boolean;
  resolved: string;
  canonical?: string;
  message?: string;
}> {
  const resolved = getResolvedWorkspaceRoot(config);
  try {
    const stat = await fs.stat(resolved);
    if (!stat.isDirectory()) {
      return { ok: false, resolved, message: `Not a directory: ${resolved}` };
    }
    const canonical = await fs.realpath(resolved);
    return { ok: true, resolved, canonical };
  } catch (err) {
    const error = err as Error;
    return { ok: false, resolved, message: error.message };
  }
}
