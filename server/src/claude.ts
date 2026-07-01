import Anthropic from "@anthropic-ai/sdk";
import type { MessageParam } from "@anthropic-ai/sdk/resources/messages/messages";
import { config } from "./config.js";
import { extractJavaScriptCode, OUTPUT_PATH_CONTRACT } from "./prompt.js";

export class ScriptConversation {
  private readonly client: Anthropic;
  private readonly messages: MessageParam[] = [];

  constructor(private readonly system: string) {
    if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not configured.");
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }

  async generate(failure?: string, requiredOutputPath = "process.argv[2]"): Promise<{ code: string; rawResponse: string }> {
    this.messages.push({
      role: "user",
      content: failure
        ? `This script failed with the following sandbox error. Fix it and return the complete corrected script as the only JavaScript code block.\n\n${OUTPUT_PATH_CONTRACT}\nThe required output path for this retry is ${requiredOutputPath}, supplied to the script as process.argv[2].\n\n${failure.slice(0, 12_000)}`
        : "Generate the complete document script now. Return exactly one JavaScript code block and no other code blocks.",
    });
    const stream = this.client.messages.stream({
      model: config.anthropicModel,
      max_tokens: 32_000,
      system: this.system,
      messages: this.messages,
    });
    const finalMessage = await stream.finalMessage();
    const rawResponse = finalMessage.content.filter((block) => block.type === "text").map((block) => block.text).join("\n");
    this.messages.push({ role: "assistant", content: rawResponse });
    return { code: extractJavaScriptCode(rawResponse), rawResponse };
  }
}
