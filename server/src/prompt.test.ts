import { describe, expect, it } from "vitest";
import { buildSystemPrompt, extractJavaScriptCode } from "./prompt.js";

describe("extractJavaScriptCode", () => {
  it("extracts a single JavaScript fence", () => expect(extractJavaScriptCode("```js\nconsole.log('ok')\n```")).toBe("console.log('ok')"));
  it("rejects missing and multiple fences", () => {
    expect(() => extractJavaScriptCode("plain text")).toThrow(/no .*fenced script/i);
    expect(() => extractJavaScriptCode("```js\na\n```\n```js\nb\n```")).toThrow(/exactly one/i);
  });
});

describe("buildSystemPrompt", () => {
  it("carries the source-only and docx constraints", () => {
    const prompt = buildSystemPrompt("REFERENCE", "QUESTIONS");
    expect(prompt).toContain("Never invent, pad, answer, or generate additional questions");
    expect(prompt).toContain("tabStops");
    expect(prompt).toContain('TextRun containing the literal tab character ("\\t")');
    expect(prompt).toContain("Do NOT use PositionalTab");
    expect(prompt).toContain("You MUST write the output file to exactly the path provided as process.argv[2]");
    expect(prompt).toContain("not worked around by choosing a different path");
    expect(prompt).toContain("REFERENCE");
    expect(prompt).toContain("QUESTIONS");
  });
});
