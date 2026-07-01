import fs from "node:fs/promises";
import path from "node:path";
import { ScriptConversation } from "./claude.js";
import { getJob, logAttempt, updateJob } from "./db.js";
import { extractReferenceText } from "./extract-reference.js";
import { buildSystemPrompt } from "./prompt.js";
import { runGeneratedScript } from "./sandbox.js";
import { createPreviews } from "./verify.js";

const TOTAL_ATTEMPTS = 3; // Initial attempt plus two correction retries.

export async function processJob(jobId: string): Promise<void> {
  try {
    const job = getJob(jobId);
    if (!job) throw new Error("Job disappeared before processing started.");
    updateJob(jobId, { status: "generating", error: null });
    const [referenceText, rawQuestions] = await Promise.all([
      extractReferenceText(job.reference_path),
      fs.readFile(job.raw_questions_path, "utf8"),
    ]);
    const extractedPath = path.join(path.dirname(job.reference_path), "reference.txt");
    await fs.writeFile(extractedPath, referenceText, "utf8");
    updateJob(jobId, { extracted_text_path: extractedPath });

    const sandboxDir = path.join(path.dirname(job.reference_path), "sandbox-output");
    await fs.mkdir(sandboxDir, { recursive: true });
    const outputPath = path.join(sandboxDir, "paper.docx");
    const conversation = new ScriptConversation(buildSystemPrompt(referenceText, rawQuestions));
    let lastFailure: string | undefined;
    let generated = false;

    for (let attempt = 1; attempt <= TOTAL_ATTEMPTS; attempt += 1) {
      let scriptPath: string | undefined;
      try {
        const response = await conversation.generate(lastFailure, `/work/${path.basename(outputPath)}`);
        scriptPath = path.join(sandboxDir, `attempt-${attempt}.js`);
        await fs.writeFile(scriptPath, response.code, "utf8");
        await fs.rm(outputPath, { force: true });
        const result = await runGeneratedScript(sandboxDir, scriptPath, outputPath);
        const executionError = result.timedOut
          ? "The generated script exceeded the 30-second wall-clock limit."
          : result.exitCode !== 0
            ? `The generated script exited with code ${result.exitCode}.\n${result.stderr || result.stdout}`
            : undefined;
        if (executionError) {
          lastFailure = executionError;
          logAttempt({ jobId, attempt, scriptPath, stdout: result.stdout, stderr: result.stderr, error: executionError });
          continue;
        }
        const stat = await fs.stat(outputPath).catch(() => undefined);
        if (!stat || stat.size < 1000) {
          lastFailure = "The script exited successfully but did not produce a valid non-empty DOCX at process.argv[2].";
          logAttempt({ jobId, attempt, scriptPath, stdout: result.stdout, stderr: result.stderr, error: lastFailure });
          continue;
        }
        logAttempt({ jobId, attempt, scriptPath, stdout: result.stdout, stderr: result.stderr });
        generated = true;
        break;
      } catch (error) {
        lastFailure = error instanceof Error ? error.message : String(error);
        logAttempt({ jobId, attempt, scriptPath, stdout: "", stderr: "", error: lastFailure });
      }
    }
    if (!generated) throw new Error(`Document generation failed after ${TOTAL_ATTEMPTS} attempts. ${lastFailure ?? "Unknown error"}`);

    updateJob(jobId, { status: "verifying", output_path: outputPath });
    const previewDir = path.join(path.dirname(job.reference_path), "previews");
    await createPreviews(outputPath, previewDir);
    updateJob(jobId, { status: "ready", output_path: outputPath, preview_dir: previewDir, error: null });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    updateJob(jobId, { status: "failed", error: message.slice(0, 20_000) });
    console.error(`[job ${jobId}] ${message}`);
  }
}
