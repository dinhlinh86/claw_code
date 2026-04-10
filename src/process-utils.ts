import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function runCommand(
  file: string,
  args: string[],
  options: { cwd: string; timeout?: number; maxBuffer?: number },
): Promise<string> {
  try {
    const { stdout, stderr } = await execFileAsync(file, args, {
      cwd: options.cwd,
      timeout: options.timeout ?? 30000,
      maxBuffer: options.maxBuffer ?? 10 * 1024 * 1024,
    });
    return formatCommandOutput(stdout, stderr);
  } catch (err: unknown) {
    throw toCommandError(err);
  }
}

export function formatCommandOutput(stdout?: string, stderr?: string): string {
  return (stdout || stderr || "").trim();
}

export function toCommandError(err: unknown): Error {
  const error = err as Error & { stdout?: string; stderr?: string };
  const stderr = error.stderr?.trim();
  const stdout = error.stdout?.trim();
  const suffix = stderr || stdout ? `\n${stderr || stdout}` : "";
  return new Error(`${error.message}${suffix}`);
}
