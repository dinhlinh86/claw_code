import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const DEFAULT_OUTPUT_LIMIT = 16 * 1024;
const SECRET_PATTERN = /(authorization\s*[:=]\s*(?:bearer\s+)?|(?:api[_-]?key|token|password|secret)\s*[:=]\s*)[^\s,;]+/gi;

export type CommandErrorDetails = {
  file?: string;
  args?: string[];
  cwd?: string;
  exitCode?: number | string;
  signal?: string;
  timedOut: boolean;
  output: string;
  outputTruncated: boolean;
};

export class CommandExecutionError extends Error {
  readonly code = "command_execution_error";
  readonly details: CommandErrorDetails;

  constructor(message: string, details: CommandErrorDetails) {
    super(message);
    this.name = "CommandExecutionError";
    this.details = details;
  }
}

export async function runCommand(
  file: string,
  args: string[],
  options: { cwd: string; timeout?: number; maxBuffer?: number; errorOutputLimit?: number },
): Promise<string> {
  try {
    const { stdout, stderr } = await execFileAsync(file, args, {
      cwd: options.cwd,
      timeout: options.timeout ?? 30000,
      maxBuffer: options.maxBuffer ?? 10 * 1024 * 1024,
    });
    return formatCommandOutput(stdout, stderr);
  } catch (err: unknown) {
    throw toCommandError(err, { file, args, cwd: options.cwd, outputLimit: options.errorOutputLimit });
  }
}

export function formatCommandOutput(stdout?: string, stderr?: string): string {
  return (stdout || stderr || "").trim();
}

export function redactCommandOutput(value: string): string {
  return value.replace(SECRET_PATTERN, "$1[REDACTED]");
}

function boundOutput(value: string, limit: number): { output: string; truncated: boolean } {
  if (value.length <= limit) return { output: value, truncated: false };
  return { output: `${value.slice(0, limit)}\n...[truncated]`, truncated: true };
}

export function toCommandError(
  err: unknown,
  context: { file?: string; args?: string[]; cwd?: string; outputLimit?: number } = {},
): CommandExecutionError {
  const error = err as Error & { stdout?: string; stderr?: string; code?: number | string; signal?: string; killed?: boolean };
  const raw = (error.stderr || error.stdout || "").trim();
  const bounded = boundOutput(redactCommandOutput(raw), context.outputLimit ?? DEFAULT_OUTPUT_LIMIT);
  const details: CommandErrorDetails = {
    file: context.file,
    args: context.args,
    cwd: context.cwd,
    exitCode: error.code,
    signal: error.signal,
    timedOut: Boolean(error.killed && error.signal),
    output: bounded.output,
    outputTruncated: bounded.truncated,
  };
  const status = error.code !== undefined ? ` (exit ${String(error.code)})` : "";
  const suffix = bounded.output ? `\n${bounded.output}` : "";
  return new CommandExecutionError(`Command failed${status}${suffix}`, details);
}
