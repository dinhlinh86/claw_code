import { getResolvedWorkspaceRoot, type PluginConfig } from "./config.js";
import { probeBridgeWorkspace } from "./bridge-contract.js";
import { getSessionStoreStatus } from "./session-store.js";
import { runCommand } from "./process-utils.js";
import { countTodoMarkers, findTestFiles } from "./workspace-scan.js";
import { getWorkspaceDirectoryStatus } from "./workspace-paths.js";

type CheckStatus = "pass" | "warn" | "skip" | "fail";

function renderCheck(name: string, status: CheckStatus, message: string): string {
  return `- ${name}: ${status} (${message})`;
}

async function getGitStatusSummary(workspaceRoot: string): Promise<{ status: CheckStatus; message: string }> {
  try {
    await runCommand("git", ["rev-parse", "--is-inside-work-tree"], { cwd: workspaceRoot, timeout: 10000 });
    const output = await runCommand("git", ["status", "--short"], { cwd: workspaceRoot, timeout: 10000 });
    const lines = output ? output.split(/\r?\n/).filter(Boolean) : [];
    return lines.length === 0
      ? { status: "pass", message: "working tree clean" }
      : { status: "warn", message: `${lines.length} changed/untracked item(s)` };
  } catch {
    return { status: "skip", message: "not a git workspace" };
  }
}

export async function buildVerifyReport(config?: PluginConfig): Promise<string> {
  const workspace = await getWorkspaceDirectoryStatus(config);
  const bridge = await probeBridgeWorkspace(config);
  const sessionStore = await getSessionStoreStatus(config);
  const workspaceRoot = getResolvedWorkspaceRoot(config);

  const todoCount = workspace.ok ? await countTodoMarkers(workspaceRoot) : 0;
  const testFiles = workspace.ok ? await findTestFiles(workspaceRoot, 6) : [];
  const git = workspace.ok ? await getGitStatusSummary(workspaceRoot) : { status: "skip" as const, message: "workspace unavailable" };

  const checks = [
    renderCheck("Workspace", workspace.ok ? "pass" : "fail", workspace.message ?? "OK"),
    renderCheck("Bridge", bridge.ok ? "pass" : "warn", bridge.message ?? "OK"),
    renderCheck("Session Store", sessionStore.ready ? "pass" : "warn", sessionStore.message),
    renderCheck("TODO/FIXME Markers", todoCount === 0 ? "pass" : "warn", `${todoCount} marker(s)`),
    renderCheck("Tests Detected", testFiles.length > 0 ? "pass" : "skip", testFiles.length > 0 ? `${testFiles.length} test file(s)` : "no test files detected"),
    renderCheck("Git Status", git.status, git.message),
  ];

  return [
    "# Claw Code Verify",
    `- workspaceRoot: ${workspaceRoot}`,
    "",
    "## Checks",
    ...checks,
    "",
    "## Test file sample",
    ...(testFiles.length > 0 ? testFiles.map((file) => `- ${file}`) : ["- none"]),
  ].join("\n");
}
