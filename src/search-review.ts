import path from "node:path";
import { runBridgeCli } from "./bridge-cli.js";
import { buildCapabilitySnapshot } from "./capabilities.js";
import { getResolvedWorkspaceRoot, type PluginConfig } from "./config.js";
import { runGrep } from "./search-tools.js";
import { findFileNameHits } from "./workspace-scan.js";

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function takeFirstLines(text: string, limit: number): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter(Boolean)
    .slice(0, limit);
}

function extractKeywords(prompt: string): string[] {
  const stopWords = new Set(["review", "this", "that", "with", "into", "from", "about", "auth", "tool"]);
  const words = prompt.toLowerCase().match(/[a-z0-9_.-]+/g) ?? [];
  const keywords: string[] = [];
  for (const word of words) {
    if (word.length < 3 || stopWords.has(word) || keywords.includes(word)) {
      continue;
    }
    keywords.push(word);
    if (keywords.length >= 3) {
      break;
    }
  }
  return keywords;
}

export async function buildSearchReport(query: string, config?: PluginConfig, limit = 6): Promise<string> {
  const workspaceRoot = getResolvedWorkspaceRoot(config);
  const snapshot = await buildCapabilitySnapshot(config);
  const fileHits = await findFileNameHits(workspaceRoot, query, limit);
  const contentOutput = await runGrep(escapeRegex(query), workspaceRoot).catch(() => "");
  const contentHits = takeFirstLines(contentOutput, limit).map((line) => `- ${line}`);
  const bridgeCommandHits = snapshot.bridge.discoveredCommands.filter((name) => name.toLowerCase().includes(query.toLowerCase())).slice(0, limit);
  const bridgeToolHits = snapshot.discoveredTools.filter((name) => name.toLowerCase().includes(query.toLowerCase())).slice(0, limit);

  const suggestions: string[] = [];
  if (fileHits[0]) {
    suggestions.push(`Use action=read path=${fileHits[0]}`);
  }
  if (bridgeCommandHits[0]) {
    suggestions.push(`Use action=show-command name=${bridgeCommandHits[0]}`);
  }
  if (bridgeToolHits[0]) {
    suggestions.push(`Use action=show-tool name=${bridgeToolHits[0]}`);
  }
  if (suggestions.length === 0) {
    suggestions.push("Try a broader query or start with action=overview.");
  }

  return [
    "# Search",
    `- query: ${query}`,
    `- workspaceRoot: ${workspaceRoot}`,
    "",
    "## File hits",
    ...(fileHits.length > 0 ? fileHits.map((file) => `- ${file}`) : ["- none"]),
    "",
    "## Content hits",
    ...(contentHits.length > 0 ? contentHits : ["- none"]),
    "",
    "## Bridge commands",
    ...(bridgeCommandHits.length > 0 ? bridgeCommandHits.map((item) => `- ${item}`) : ["- none"]),
    "",
    "## Bridge tools",
    ...(bridgeToolHits.length > 0 ? bridgeToolHits.map((item) => `- ${item}`) : ["- none"]),
    "",
    "## Suggested next actions",
    ...suggestions.map((item) => `- ${item}`),
  ].join("\n");
}

export async function buildReviewReport(prompt: string, config?: PluginConfig, limit = 3): Promise<string> {
  const snapshot = await buildCapabilitySnapshot(config);
  const keywords = extractKeywords(prompt);

  let summaryLines = ["- unavailable"];
  try {
    const summary = await runBridgeCli(["summary"], config);
    summaryLines = takeFirstLines(summary, 4).map((line) => `- ${line}`);
  } catch {
    summaryLines = ["- unavailable"];
  }

  let routeLines = ["- unavailable"];
  try {
    const route = await runBridgeCli(["route", prompt, "--limit", String(limit)], config);
    routeLines = takeFirstLines(route, 4).map((line) => `- ${line}`);
  } catch {
    routeLines = ["- unavailable"];
  }

  const candidateFiles = keywords.length > 0 ? await findFileNameHits(getResolvedWorkspaceRoot(config), keywords[0], limit) : [];

  const suggestions = [
    ...(keywords[0] ? [`Use action=search query=${keywords[0]}`] : []),
    `Use action=bootstrap prompt="${prompt}" if you want a persisted bridge session.`,
    snapshot.sessionStore.count > 0 ? "Use action=latest-session to inspect the newest stored session." : "Use action=sessions after bootstrap to inspect stored session state.",
  ];

  return [
    "# Review",
    `- prompt: ${prompt}`,
    "",
    "## Workspace summary",
    ...summaryLines,
    "",
    "## Route hint",
    ...routeLines,
    "",
    "## Focus keywords",
    ...(keywords.length > 0 ? keywords.map((word) => `- ${word}`) : ["- none"]),
    "",
    "## Candidate files",
    ...(candidateFiles.length > 0 ? candidateFiles.map((file) => `- ${file}`) : ["- none"]),
    "",
    "## Recommended next actions",
    ...suggestions.map((item) => `- ${item}`),
  ].join("\n");
}
