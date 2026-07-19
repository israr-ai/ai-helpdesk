import { createGoogle } from "@ai-sdk/google";
import { generateText } from "ai";

export async function polishReply(body: string): Promise<string> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY environment variable is required");
  }

  const google = createGoogle({ apiKey: process.env.GEMINI_API_KEY });

  const { text } = await generateText({
    model: google("gemini-flash-latest"),
    system:
      "You polish customer support reply drafts written by support agents. " +
      "Improve grammar, clarity, and tone while keeping the meaning, facts, and intent unchanged. " +
      "Keep it concise. Reply with only the polished text, no preamble or quotes.",
    prompt: body,
  });

  return text.trim();
}
