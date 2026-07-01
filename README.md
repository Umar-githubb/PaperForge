# PaperForge Direct

PaperForge Direct is a single-team MVP that turns a reference question paper plus raw questions into a verified `.docx`. Claude writes a purpose-built `docx` script for each paper; that untrusted script runs inside a locked-down Docker container; LibreOffice and Poppler render the result into inline page previews.

This is a new, standalone repository. It shares no code or runtime dependencies with another PaperForge project.

## Hard requirements

- Node.js 22+
- **Docker Desktop / Docker Engine is mandatory.** Generated code never runs on the host. The API refuses to proceed if the sandbox cannot start.
- LibreOffice (`soffice`) available on `PATH`
- Poppler (`pdftoppm`) available on `PATH`
- An Anthropic API key with access to the configured model

On Windows, add the LibreOffice `program` directory and Poppler `Library/bin` (or equivalent) to `PATH`. Command locations can instead be supplied through the override variables shown in `.env.example`.

## Setup

```powershell
Copy-Item .env.example .env
# Edit .env and set ANTHROPIC_API_KEY
npm install
npm run setup:sandbox
docker pull node:22-alpine
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the Express API on port 8787.

The current default, verified against Anthropic's model documentation on 1 July 2026, is `claude-opus-4-8`. Override it with `ANTHROPIC_MODEL` without changing code.

## Production build

```powershell
npm run build
npm run start
```

The production command starts the API. Serve `client/dist` with your preferred static host or reverse proxy.

## Pipeline and security boundary

1. The API stores job metadata in SQLite and job files under `jobs/{jobId}`.
2. Mammoth extracts DOCX text; `pdf-parse` extracts PDF text.
3. Claude returns exactly one fenced JavaScript script.
4. Docker runs it with no network, one CPU, 512 MB memory, a 30-second timeout, a read-only root filesystem, all Linux capabilities dropped, and a 64-process limit. Only the sandbox `docx` `node_modules` is mounted read-only and that job's sandbox output directory is mounted writable.
5. A failed script is returned to Claude for correction, up to two retries after the initial attempt. Every attempt is recorded in SQLite.
6. LibreOffice converts the DOCX to PDF and `pdftoppm` creates JPEG previews. A job is not marked ready until previews exist.

## API

- `POST /api/papers` — multipart fields `reference` and `rawQuestions`
- `GET /api/papers/{jobId}` — job status, errors, preview and download URLs
- `GET /api/papers/{jobId}/preview/{pageNumber}` — JPEG page
- `GET /api/papers/{jobId}/download` — final DOCX

## Tests

```powershell
npm test
npm run build
```

An actual end-to-end generation additionally requires all external prerequisites above, a live API key, and a reference PDF/DOCX.
