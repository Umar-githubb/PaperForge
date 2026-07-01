import fs from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
// The package root executes a debug fixture when loaded from ESM; import the parser itself.
import pdfParse from "pdf-parse/lib/pdf-parse.js";

export async function extractReferenceText(filePath: string): Promise<string> {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".docx") {
    const result = await mammoth.extractRawText({ path: filePath });
    return requireUsefulText(result.value);
  }
  if (extension === ".pdf") {
    const result = await pdfParse(await fs.readFile(filePath));
    return requireUsefulText(result.text);
  }
  throw new Error("Unsupported reference type. Upload a PDF or DOCX file.");
}

function requireUsefulText(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (normalized.length < 20) {
    throw new Error("The reference file did not contain enough extractable text. Scanned/image-only PDFs need OCR before upload.");
  }
  return normalized;
}
