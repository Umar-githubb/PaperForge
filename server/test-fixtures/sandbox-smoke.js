const fs = require("node:fs");
const { Document, Packer, Paragraph, TextRun } = require("docx");

async function main() {
  const output = process.argv[2];
  if (!output) throw new Error("Missing output path");
  const document = new Document({
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 } } },
      children: [new Paragraph({ children: [new TextRun({ text: "PaperForge Direct sandbox smoke test", bold: true })] })],
    }],
  });
  fs.writeFileSync(output, await Packer.toBuffer(document));
}

main().catch((error) => { console.error(error); process.exit(1); });
