import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import cors from "cors";
import express from "express";
import multer from "multer";
import { config } from "./config.js";
import { createJob, getJob } from "./db.js";
import { processJob } from "./pipeline.js";

await fs.mkdir(config.jobsDir, { recursive: true });
const app = express();
app.use(cors({ origin: true }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, fields: 5 } });

app.get("/api/health", (_request, response) => response.json({ ok: true }));

app.post("/api/papers", upload.single("reference"), async (request, response, next) => {
  try {
    if (!request.file) return response.status(400).json({ error: "A reference PDF or DOCX is required." });
    const rawQuestions = typeof request.body.rawQuestions === "string" ? request.body.rawQuestions.trim() : "";
    if (!rawQuestions) return response.status(400).json({ error: "Raw questions are required." });
    const extension = path.extname(request.file.originalname).toLowerCase();
    if (![".pdf", ".docx"].includes(extension)) return response.status(400).json({ error: "Reference must be a PDF or DOCX file." });

    const jobId = randomUUID();
    const jobDir = path.join(config.jobsDir, jobId);
    await fs.mkdir(jobDir, { recursive: true });
    const referencePath = path.join(jobDir, `reference${extension}`);
    const rawQuestionsPath = path.join(jobDir, "raw-questions.txt");
    await Promise.all([
      fs.writeFile(referencePath, request.file.buffer),
      fs.writeFile(rawQuestionsPath, rawQuestions, "utf8"),
    ]);
    createJob({ id: jobId, reference_path: referencePath, raw_questions_path: rawQuestionsPath });
    setImmediate(() => void processJob(jobId));
    return response.status(202).json({ jobId, status: "queued" });
  } catch (error) { return next(error); }
});

app.get("/api/papers/:jobId", async (request, response, next) => {
  try {
    const job = getJob(request.params.jobId);
    if (!job) return response.status(404).json({ error: "Job not found." });
    let previewImageUrls: string[] = [];
    if (job.status === "ready" && job.preview_dir) {
      previewImageUrls = (await fs.readdir(job.preview_dir)).filter((name) => /^page-\d+\.jpg$/i.test(name))
        .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]))
        .map((_, index) => `/api/papers/${job.id}/preview/${index + 1}`);
    }
    return response.json({ jobId: job.id, status: job.status, error: job.error, previewImageUrls, downloadUrl: job.status === "ready" ? `/api/papers/${job.id}/download` : null });
  } catch (error) { return next(error); }
});

app.get("/api/papers/:jobId/download", (request, response) => {
  const job = getJob(request.params.jobId);
  if (!job || job.status !== "ready" || !job.output_path) return response.status(404).json({ error: "Finished document not found." });
  return response.download(job.output_path, "question-paper.docx");
});

app.get("/api/papers/:jobId/preview/:pageNumber", async (request, response) => {
  const job = getJob(request.params.jobId);
  const page = Number(request.params.pageNumber);
  if (!job || job.status !== "ready" || !job.preview_dir || !Number.isInteger(page) || page < 1) return response.status(404).json({ error: "Preview page not found." });
  const files = (await fs.readdir(job.preview_dir)).filter((name) => /^page-\d+\.jpg$/i.test(name))
    .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]));
  const filename = files[page - 1];
  if (!filename) return response.status(404).json({ error: "Preview page not found." });
  return response.sendFile(path.join(job.preview_dir, filename));
});

app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  const message = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
    ? "Reference file must be 25 MB or smaller."
    : error instanceof Error ? error.message : "Unexpected server error.";
  console.error(error);
  response.status(500).json({ error: message });
});

app.listen(config.port, () => console.log(`PaperForge Direct API listening on http://localhost:${config.port}`));

