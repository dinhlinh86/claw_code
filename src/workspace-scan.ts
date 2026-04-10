import path from "node:path";
import { promises as fs } from "node:fs";

const EXCLUDED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  ".openclaw",
  ".openclaw_test_home",
  "openclaw_test_output",
]);

const TEXT_FILE_EXTENSIONS = new Set([
  ".md",
  ".txt",
  ".json",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".rs",
  ".yml",
  ".yaml",
  ".toml",
  ".sh",
]);

async function walkFiles(currentDir: string, rootDir: string, limit: number, results: string[]): Promise<void> {
  if (results.length >= limit) {
    return;
  }

  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (results.length >= limit) {
      return;
    }

    const fullPath = path.join(currentDir, entry.name);
    const relativePath = path.relative(rootDir, fullPath);

    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) {
        continue;
      }
      await walkFiles(fullPath, rootDir, limit, results);
      continue;
    }

    if (entry.isFile()) {
      results.push(relativePath);
    }
  }
}

async function readSmallTextFile(filePath: string): Promise<string | null> {
  const buffer = await fs.readFile(filePath);
  if (buffer.byteLength > 256 * 1024) {
    return null;
  }
  const sample = buffer.subarray(0, Math.min(buffer.byteLength, 8192));
  if (sample.includes(0)) {
    return null;
  }
  return buffer.toString("utf8");
}

export async function walkWorkspaceFiles(rootDir: string, limit = 1500): Promise<string[]> {
  const results: string[] = [];
  await walkFiles(rootDir, rootDir, limit, results);
  return results;
}

export async function listTopLevelEntries(rootDir: string, limit = 8): Promise<string[]> {
  const entries = await fs.readdir(rootDir, { withFileTypes: true });
  return entries
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name));
}

export async function findFileNameHits(rootDir: string, query: string, limit = 8): Promise<string[]> {
  const files = await walkWorkspaceFiles(rootDir, 2000);
  const normalizedQuery = query.trim().toLowerCase();
  return files.filter((file) => file.toLowerCase().includes(normalizedQuery)).slice(0, limit);
}

export async function countTodoMarkers(rootDir: string): Promise<number> {
  const files = await walkWorkspaceFiles(rootDir, 1200);
  let count = 0;

  for (const relativeFile of files) {
    const extension = path.extname(relativeFile).toLowerCase();
    if (!TEXT_FILE_EXTENSIONS.has(extension)) {
      continue;
    }
    const text = await readSmallTextFile(path.join(rootDir, relativeFile));
    if (!text) {
      continue;
    }
    count += [...text.matchAll(/\b(TODO|FIXME|HACK|XXX)\b/g)].length;
  }

  return count;
}

export async function findTestFiles(rootDir: string, limit = 8): Promise<string[]> {
  const files = await walkWorkspaceFiles(rootDir, 2000);
  return files
    .filter((file) => /(^|\/)(test|tests)\//.test(file) || /\.(test|spec)\.[^./]+$/i.test(file))
    .slice(0, limit);
}
