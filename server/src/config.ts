import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const projectRoot = path.resolve(serverRoot, "..");

export const config = {
  port: Number(process.env.PORT ?? 8787),
  anthropicModel: process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8",
  jobsDir: path.resolve(process.env.JOBS_DIR ?? path.join(projectRoot, "jobs")),
  databasePath: path.resolve(process.env.DATABASE_PATH ?? path.join(projectRoot, "data", "paperforge.sqlite")),
  sandboxNodeModules: path.join(serverRoot, "sandbox", "node_modules"),
  dockerCommand: process.env.DOCKER_COMMAND ?? "docker",
  sandboxImage: process.env.SANDBOX_IMAGE ?? "node:22-alpine",
  sofficeCommand: process.env.SOFFICE_COMMAND ?? "soffice",
  pdftoppmCommand: process.env.PDFTOPPM_COMMAND ?? "pdftoppm",
};

