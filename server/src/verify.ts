import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config.js";
import { runProcess } from "./process.js";

export async function createPreviews(docxPath: string, previewDir: string): Promise<string[]> {
  await fs.mkdir(previewDir, { recursive: true });
  const office = await runProcess(config.sofficeCommand, ["--headless", "--convert-to", "pdf", "--outdir", previewDir, docxPath], { timeoutMs: 60_000 })
    .catch((error) => { throw commandError("LibreOffice", config.sofficeCommand, error); });
  if (office.timedOut || office.exitCode !== 0) throw new Error(`LibreOffice conversion failed: ${office.stderr || office.stdout || "timed out"}`);

  const expectedPdf = path.join(previewDir, `${path.basename(docxPath, path.extname(docxPath))}.pdf`);
  await fs.access(expectedPdf).catch(() => { throw new Error("LibreOffice reported success but did not create the expected PDF."); });
  const prefix = path.join(previewDir, "page");
  const render = await runProcess(config.pdftoppmCommand, ["-jpeg", "-r", "130", expectedPdf, prefix], { timeoutMs: 60_000 })
    .catch((error) => { throw commandError("pdftoppm", config.pdftoppmCommand, error); });
  if (render.timedOut || render.exitCode !== 0) throw new Error(`PDF preview rendering failed: ${render.stderr || render.stdout || "timed out"}`);

  const pages = (await fs.readdir(previewDir)).filter((name) => /^page-\d+\.jpg$/i.test(name))
    .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]));
  if (pages.length === 0) throw new Error("Preview rendering completed without producing any JPEG pages.");
  return pages;
}

function commandError(label: string, command: string, error: unknown): Error {
  return new Error(`${label} is required but '${command}' could not be started: ${error instanceof Error ? error.message : String(error)}`);
}

