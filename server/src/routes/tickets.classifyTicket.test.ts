import { beforeAll, beforeEach, describe, expect, it, mock } from "bun:test";

const generateTextMock = mock(async (_options: { system: string; prompt: string }) => ({
  text: "technical_question",
}));

mock.module("ai", () => ({ generateText: generateTextMock }));

let classifyTicket: typeof import("./tickets").classifyTicket;

beforeAll(async () => {
  ({ classifyTicket } = await import("./tickets"));
});

beforeEach(() => {
  generateTextMock.mockClear();
});

describe("classifyTicket", () => {
  it("returns the matching category when the model replies with a known category", async () => {
    generateTextMock.mockImplementationOnce(async () => ({ text: "refund_request" }));

    const result = await classifyTicket("Refund please", "I'd like a refund for my last order.");

    expect(result).toBe("refund_request");
  });

  it("trims whitespace and normalizes case before matching", async () => {
    generateTextMock.mockImplementationOnce(async () => ({ text: "  General_Question  \n" }));

    const result = await classifyTicket("Question", "How do I reset my password?");

    expect(result).toBe("general_question");
  });

  it("returns null when the model can't confidently pick a category", async () => {
    generateTextMock.mockImplementationOnce(async () => ({ text: "unclear" }));

    const result = await classifyTicket("Hi", "not sure what this is about");

    expect(result).toBeNull();
  });

  it("returns null for any other unrecognized model output", async () => {
    generateTextMock.mockImplementationOnce(async () => ({ text: "not a real category" }));

    const result = await classifyTicket("Hi", "hello there");

    expect(result).toBeNull();
  });

  it("includes the subject and body in the prompt", async () => {
    await classifyTicket("Billing issue", "I was charged twice this month.");

    const call = generateTextMock.mock.calls[0][0];
    expect(call.prompt).toBe("Subject: Billing issue\n\nI was charged twice this month.");
  });

  it("throws when GEMINI_API_KEY is not configured", async () => {
    const original = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      await expect(classifyTicket("Hi", "hello")).rejects.toThrow(
        "GEMINI_API_KEY environment variable is required",
      );
    } finally {
      process.env.GEMINI_API_KEY = original;
    }
  });
});
