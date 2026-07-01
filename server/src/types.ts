export const JOB_STATUSES = ["queued", "generating", "verifying", "ready", "failed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export interface JobRow {
  id: string;
  status: JobStatus;
  created_at: string;
  updated_at: string;
  reference_path: string;
  raw_questions_path: string;
  extracted_text_path: string | null;
  output_path: string | null;
  preview_dir: string | null;
  error: string | null;
}

