import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { config } from "./config.js";
import type { JobRow, JobStatus } from "./types.js";

fs.mkdirSync(path.dirname(config.databasePath), { recursive: true });
const db = new Database(config.databasePath);
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    reference_path TEXT NOT NULL,
    raw_questions_path TEXT NOT NULL,
    extracted_text_path TEXT,
    output_path TEXT,
    preview_dir TEXT,
    error TEXT
  );
  CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id TEXT NOT NULL,
    attempt_number INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    script_path TEXT,
    stdout TEXT NOT NULL DEFAULT '',
    stderr TEXT NOT NULL DEFAULT '',
    error TEXT,
    FOREIGN KEY(job_id) REFERENCES jobs(id)
  );
`);

export function createJob(job: Pick<JobRow, "id" | "reference_path" | "raw_questions_path">): void {
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO jobs (id, status, created_at, updated_at, reference_path, raw_questions_path)
    VALUES (?, 'queued', ?, ?, ?, ?)`).run(job.id, now, now, job.reference_path, job.raw_questions_path);
}

export function getJob(id: string): JobRow | undefined {
  return db.prepare("SELECT * FROM jobs WHERE id = ?").get(id) as JobRow | undefined;
}

export function updateJob(id: string, fields: Partial<Pick<JobRow, "extracted_text_path" | "output_path" | "preview_dir" | "error">> & { status?: JobStatus }): void {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  const assignments = entries.map(([key]) => `${key} = ?`).join(", ");
  const values = entries.map(([, value]) => value);
  db.prepare(`UPDATE jobs SET ${assignments}${assignments ? ", " : ""}updated_at = ? WHERE id = ?`)
    .run(...values, new Date().toISOString(), id);
}

export function logAttempt(input: { jobId: string; attempt: number; scriptPath?: string; stdout: string; stderr: string; error?: string }): void {
  db.prepare(`INSERT INTO attempts (job_id, attempt_number, created_at, script_path, stdout, stderr, error)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(input.jobId, input.attempt, new Date().toISOString(), input.scriptPath ?? null, input.stdout, input.stderr, input.error ?? null);
}

