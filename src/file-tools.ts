import { promises as fs } from "node:fs";
import { ValidationError } from "./errors.js";

const MAX_FILE_BYTES = 1024 * 1024;
const BINARY_SAMPLE_BYTES = 8192;

async function readTextFile(filePath: string): Promise<string> {
  const buffer = await fs.readFile(filePath);
  if (buffer.byteLength > MAX_FILE_BYTES) {
    throw new ValidationError(`File too large to read safely: ${filePath}`);
  }
  const sample = buffer.subarray(0, Math.min(buffer.byteLength, BINARY_SAMPLE_BYTES));
  if (sample.includes(0)) {
    throw new ValidationError(`Binary file reads are not supported: ${filePath}`);
  }
  return buffer.toString("utf8");
}

export async function readFileRange(filePath: string, startLine?: number, endLine?: number): Promise<string> {
  const text = await readTextFile(filePath);
  if (startLine === undefined && endLine === undefined) {
    return text;
  }
  const lines = text.split(/\r?\n/);
  const startIndex = Math.max((startLine ?? 1) - 1, 0);
  const endIndex = endLine === undefined ? lines.length : Math.max(endLine, 0);
  return lines.slice(startIndex, endIndex).join("\n");
}

export async function replaceExact(filePath: string, oldString: string, newString: string): Promise<string> {
  if (oldString === newString) {
    throw new ValidationError("old_string and new_string must differ");
  }
  const original = await readTextFile(filePath);
  const matchCount = original.split(oldString).length - 1;
  if (matchCount === 0) {
    throw new ValidationError("old_string not found in file");
  }
  if (matchCount > 1) {
    throw new ValidationError(`old_string must be unique in file; found ${matchCount} matches`);
  }
  const updated = original.replace(oldString, newString);
  if (Buffer.byteLength(updated, "utf8") > MAX_FILE_BYTES) {
    throw new ValidationError(`Edited file would exceed safe size limit: ${filePath}`);
  }
  await fs.writeFile(filePath, updated, "utf8");
  return updated;
}
