import path from "node:path";
import { promises as fs } from "node:fs";
import { getResolvedClawCodeRoot, type PluginConfig } from "./config.js";
import { getVerifiedClawCodeRoot } from "./bridge-cli.js";
import { ValidationError, WorkspaceBoundaryError } from "./errors.js";

export type StoredSession = {
  sessionId: string;
  prompt: string;
  source: string;
  messageCount: number;
  tokenIn: number | null;
  tokenOut: number | null;
  updatedAt: string;
  filePath: string;
  raw: Record<string, unknown>;
};

export type SessionStoreStatus = {
  ready: boolean;
  exists: boolean;
  path: string;
  count: number;
  latestSessionId?: string;
  message: string;
};

export function validateSessionId(sessionId: string): string {
  if (sessionId.length < 1 || sessionId.length > 128 || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(sessionId)) {
    throw new ValidationError("Invalid session_id: use 1-128 ASCII letters, digits, dot, underscore, or hyphen; first character must be alphanumeric");
  }
  return sessionId;
}

async function getSessionStoreDir(config?: PluginConfig): Promise<string> {
  const clawCodeRoot = await getVerifiedClawCodeRoot(config);
  return path.join(clawCodeRoot, ".port_sessions");
}

async function readSessionFile(filePath: string): Promise<StoredSession> {
  const stat = await fs.stat(filePath);
  const data = JSON.parse(await fs.readFile(filePath, "utf8")) as Record<string, unknown>;
  const tokenUsage = (data.token_usage ?? {}) as Record<string, unknown>;
  const messages = Array.isArray(data.messages) ? data.messages : [];
  return {
    sessionId: typeof data.session_id === "string" ? data.session_id : path.basename(filePath, ".json"),
    prompt: typeof data.prompt === "string" ? data.prompt : "",
    source: typeof data.source === "string" ? data.source : "unknown",
    messageCount: messages.length,
    tokenIn: typeof tokenUsage.in === "number" ? tokenUsage.in : null,
    tokenOut: typeof tokenUsage.out === "number" ? tokenUsage.out : null,
    updatedAt: stat.mtime.toISOString(),
    filePath,
    raw: data,
  };
}

export async function getSessionStoreStatus(config?: PluginConfig): Promise<SessionStoreStatus> {
  const fallbackPath = path.join(getResolvedClawCodeRoot(config), ".port_sessions");

  try {
    const sessionStoreDir = await getSessionStoreDir(config);
    const stat = await fs.stat(sessionStoreDir).catch(() => null);
    if (!stat || !stat.isDirectory()) {
      return {
        ready: true,
        exists: false,
        path: sessionStoreDir,
        count: 0,
        message: "Session store has not been created yet",
      };
    }

    const entries = (await fs.readdir(sessionStoreDir)).filter((entry) => entry.endsWith(".json")).sort().reverse();
    return {
      ready: true,
      exists: true,
      path: sessionStoreDir,
      count: entries.length,
      latestSessionId: entries[0] ? path.basename(entries[0], ".json") : undefined,
      message: entries.length > 0 ? `Found ${entries.length} stored session(s)` : "No stored sessions yet",
    };
  } catch (err) {
    const error = err as Error;
    return {
      ready: false,
      exists: false,
      path: fallbackPath,
      count: 0,
      message: error.message,
    };
  }
}

export async function listStoredSessions(config?: PluginConfig, limit = 10): Promise<StoredSession[]> {
  const status = await getSessionStoreStatus(config);
  if (!status.ready || !status.exists) {
    return [];
  }

  const entries = (await fs.readdir(status.path))
    .filter((entry) => entry.endsWith(".json"))
    .sort()
    .reverse()
    .slice(0, limit);

  return Promise.all(entries.map((entry) => readSessionFile(path.join(status.path, entry))));
}

export async function getStoredSession(sessionId: string, config?: PluginConfig): Promise<StoredSession | null> {
  validateSessionId(sessionId);
  const status = await getSessionStoreStatus(config);
  if (!status.ready || !status.exists) {
    return null;
  }

  const filePath = path.resolve(status.path, `${sessionId}.json`);
  const relative = path.relative(status.path, filePath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new WorkspaceBoundaryError("Session path escapes .port_sessions");
  }
  const stat = await fs.stat(filePath).catch(() => null);
  if (!stat || !stat.isFile()) {
    return null;
  }

  return readSessionFile(filePath);
}

export async function getLatestStoredSession(config?: PluginConfig): Promise<StoredSession | null> {
  const sessions = await listStoredSessions(config, 1);
  return sessions[0] ?? null;
}

export async function buildSessionsReport(config?: PluginConfig, limit = 10): Promise<string> {
  const status = await getSessionStoreStatus(config);
  const lines = [
    "# Sessions",
    `- ready: ${status.ready}`,
    `- path: ${status.path}`,
    `- count: ${status.count}`,
    `- message: ${status.message}`,
    "",
    "## Items",
  ];

  if (!status.ready) {
    lines.push("- session inspection unavailable until bridge root is valid");
    return lines.join("\n");
  }

  const sessions = await listStoredSessions(config, limit);
  if (sessions.length === 0) {
    lines.push("- none");
    return lines.join("\n");
  }

  for (const session of sessions) {
    lines.push(
      `- ${session.sessionId} source=${session.source} messages=${session.messageCount} updated=${session.updatedAt}`,
    );
  }

  return lines.join("\n");
}

export async function buildShowSessionReport(sessionId: string, config?: PluginConfig): Promise<string> {
  const session = await getStoredSession(sessionId, config);
  if (!session) {
    return ["# Session", `- session_id: ${sessionId}`, "- status: not found"].join("\n");
  }

  const messages = Array.isArray(session.raw.messages) ? session.raw.messages : [];
  const previewLines = messages.slice(0, 3).map((message, index) => {
    const item = message as Record<string, unknown>;
    return `- [${index + 1}] ${String(item.role ?? "unknown")}: ${String(item.content ?? "")}`;
  });

  return [
    `# Session ${session.sessionId}`,
    `- source: ${session.source}`,
    `- prompt: ${session.prompt}`,
    `- messages: ${session.messageCount}`,
    `- tokens: in=${session.tokenIn ?? "n/a"} out=${session.tokenOut ?? "n/a"}`,
    `- updated: ${session.updatedAt}`,
    `- path: ${session.filePath}`,
    "",
    "## Message preview",
    ...(previewLines.length > 0 ? previewLines : ["- none"]),
  ].join("\n");
}

export async function buildLatestSessionReport(config?: PluginConfig): Promise<string> {
  const latest = await getLatestStoredSession(config);
  if (!latest) {
    return ["# Latest Session", "- status: none"].join("\n");
  }
  return buildShowSessionReport(latest.sessionId, config);
}
