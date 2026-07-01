import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { config } from "./config.js";
import { runProcess, type ProcessResult } from "./process.js";

export async function runGeneratedScript(sandboxDir: string, scriptPath: string, outputPath: string): Promise<ProcessResult> {
  await fs.access(config.sandboxNodeModules).catch(() => {
    throw new Error("Sandbox dependencies are missing. Run `npm run setup:sandbox` first.");
  });
  // The container runs as the non-root node user (UID/GID 1000), while the
  // backend may create this job-scoped bind mount as a different host user.
  await fs.chmod(sandboxDir, 0o777);
  const containerName = `paperforge-${randomUUID()}`;
  const args = [
    "run", "--rm", "--name", containerName,
    "--network", "none",
    "--memory", "512m", "--memory-swap", "512m",
    "--cpus", "1", "--pids-limit", "64",
    "--read-only", "--cap-drop", "ALL",
    "--security-opt", "no-new-privileges",
    "--tmpfs", "/tmp:rw,noexec,nosuid,size=32m",
    "--user", "node", "--workdir", "/work",
    "--mount", `type=bind,source=${path.resolve(config.sandboxNodeModules)},target=/work/node_modules,readonly`,
    "--mount", `type=bind,source=${path.resolve(sandboxDir)},target=/work`,
    config.sandboxImage,
    "node", `/work/${path.basename(scriptPath)}`, `/work/${path.basename(outputPath)}`,
  ];
  try {
    return await runProcess(config.dockerCommand, args, { timeoutMs: 30_000 });
  } catch (error) {
    throw new Error(`Could not start Docker sandbox: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    // This is a no-op after a normal --rm exit and forcibly removes a timed-out container.
    const cleanup = spawn(config.dockerCommand, ["rm", "-f", containerName], { windowsHide: true, stdio: "ignore" });
    cleanup.unref();
  }
}
