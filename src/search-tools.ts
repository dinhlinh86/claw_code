import { runCommand } from "./process-utils.js";

export async function runGlob(pattern: string, cwd: string): Promise<string> {
  return runCommand(
    "bash",
    [
      "-lc",
      'shopt -s globstar nullglob dotglob; pattern="$1"; root="$2"; cd "$root"; for f in $pattern; do realpath "$f"; done',
      "_",
      pattern,
      cwd,
    ],
    { cwd, timeout: 30000, maxBuffer: 10 * 1024 * 1024 },
  );
}

export async function runGrep(pattern: string, targetPath: string, include?: string): Promise<string> {
  const args = ["-RInE"];
  if (include) {
    args.push(`--include=${include}`);
  }
  args.push(pattern, targetPath);
  try {
    return await runCommand("grep", args, {
      cwd: targetPath,
      timeout: 30000,
      maxBuffer: 10 * 1024 * 1024,
    });
  } catch (err: unknown) {
    const error = err as Error & { message?: string };
    if (/Command failed: grep/.test(error.message ?? "") && /\n$/.test(error.message ?? "")) {
      return "";
    }
    if ((error.message ?? "").includes("Command failed: grep") && !(error.message ?? "").includes("\n")) {
      return "";
    }
    throw error;
  }
}

export async function runLs(targetPath: string): Promise<string> {
  return runCommand("ls", ["-la", targetPath], {
    cwd: targetPath,
    timeout: 30000,
    maxBuffer: 10 * 1024 * 1024,
  });
}
