import { spawn } from "node:child_process";

export interface ProcessResult { exitCode: number | null; stdout: string; stderr: string; timedOut: boolean }

export function runProcess(command: string, args: string[], options: { cwd?: string; timeoutMs: number }): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: options.cwd, windowsHide: true });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const append = (current: string, chunk: Buffer) => (current + chunk.toString()).slice(-100_000);
    child.stdout.on("data", (chunk: Buffer) => { stdout = append(stdout, chunk); });
    child.stderr.on("data", (chunk: Buffer) => { stderr = append(stderr, chunk); });
    child.once("error", reject);
    const timer = setTimeout(() => { timedOut = true; child.kill("SIGKILL"); }, options.timeoutMs);
    child.once("close", (exitCode) => { clearTimeout(timer); resolve({ exitCode, stdout, stderr, timedOut }); });
  });
}

