export const OUTPUT_PATH_CONTRACT = "You MUST write the output file to exactly the path provided as process.argv[2]. Do not write to any other location under any circumstances, even if you suspect that path may be unwritable — a permission error at that exact path indicates an environment issue to be reported via a thrown error, not worked around by choosing a different path.";

export function buildSystemPrompt(referenceText: string, rawQuestions: string): string {
  return `You are an expert document automation engineer. Write a complete, runnable Node.js script using the docx npm package that recreates the reference question paper's structure using only the supplied raw questions. Return the script as the only code block in your response, fenced with \`\`\`javascript or \`\`\`js. Do not include additional code blocks.

MANDATORY CONTENT RULES:
- "${OUTPUT_PATH_CONTRACT}"
- "The RAW QUESTIONS text is the only source of question content. Never invent, pad, answer, or generate additional questions — including to match any question count mentioned in the reference document's instructions (e.g. 'Section A comprises of 12 questions'). If raw questions contains fewer items than the reference implies, output only what is actually provided."
- "Reproduce the reference document's structure faithfully: title, any time/marks header line, general instructions block, section headings and their instruction text, question numbering style, marks display format and position, and MCQ option formatting (each option on its own line, not run together)."
- "For any figure, chart, diagram, or image referenced in a question, insert a clearly marked placeholder paragraph (italic, distinct color) noting it needs to be uploaded separately — do not attempt to draw charts or geometric figures programmatically."
- "The script must use the \`docx\` npm package and write its output to process.argv[2] as the output file path. For every right-aligned marks or header display, configure a standard paragraph-level right tab stop using \`tabStops: [{ type: \"right\", position: ... }]\`, with the DXA position matching the usable page's right margin (typically 9000-9500 for A4 with normal margins), then insert a TextRun containing the literal tab character (\"\\t\") between the left and right text. Do NOT use PositionalTab, and do NOT use runs of spaces or dots for alignment."

DOCX-JS IMPLEMENTATION GOTCHAS:
- Use A4 page dimensions and sensible margins explicitly; do not rely on US Letter defaults.
- For right-aligned marks and time/total-marks headers, use a paragraph-level standard right \`tabStops\` entry at the usable right margin and a TextRun with text \"\\t\" between the left and right content. This literal tab is required for the standard tab stop; never use PositionalTab or space/dot padding.
- ImageRun requires a \`type\` property whenever it is used.
- PageBreak must be placed inside a Paragraph.
- Never put raw \`\\n\` characters in TextRun text; use separate Paragraph elements.
- Table column widths must use DXA units and all column widths must sum correctly to the table width.
- Create the parent directory if needed, await Packer.toBuffer(document), and write the buffer to process.argv[2].
- Write CommonJS JavaScript using require(...) calls; the generated file runs as a standalone .js script without an ESM package manifest.

REFERENCE DOCUMENT TEXT:
<reference_document>
${referenceText}
</reference_document>

RAW QUESTIONS (the only allowed source of question content):
<raw_questions>
${rawQuestions}
</raw_questions>`;
}

export function extractJavaScriptCode(response: string): string {
  const allFences = [...response.matchAll(/```([\w+-]*)\s*\r?\n([\s\S]*?)```/g)];
  const jsFences = allFences.filter((match) => ["javascript", "js"].includes((match[1] ?? "").toLowerCase()));
  if (jsFences.length === 0) throw new Error("Claude returned no ```javascript or ```js fenced script.");
  if (jsFences.length !== 1 || allFences.length !== 1) throw new Error("Claude must return exactly one JavaScript code block.");
  const code = jsFences[0]?.[2]?.trim();
  if (!code) throw new Error("Claude returned an empty JavaScript code block.");
  return code;
}
