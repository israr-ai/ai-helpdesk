import { beforeAll, beforeEach, describe, expect, it, mock } from "bun:test";

const generateTextMock = mock(async (_options: { system: string; prompt: string }) => ({
  text: "Thanks for reaching out.",
}));

mock.module("ai", () => ({ generateText: generateTextMock }));

let polishReply: typeof import("./tickets").polishReply;

beforeAll(async () => {
  ({ polishReply } = await import("./tickets"));
});

beforeEach(() => {
  generateTextMock.mockClear();
});

describe("polishReply", () => {
  it("signs the polished text with the agent's name and the codewithmosh.com link", async () => {
    const result = await polishReply("thx for the msg", "Alice Agent", null);

    expect(result).toBe("Thanks for reaching out.\n\n— Alice Agent\nhttps://codewithmosh.com");
  });

  it("passes the raw draft as the prompt", async () => {
    await polishReply("thx for the msg", "Alice Agent", null);

    const call = generateTextMock.mock.calls[0][0];
    expect(call.prompt).toBe("thx for the msg");
  });

  it("instructs the model to greet the customer by first name when one is known", async () => {
    await polishReply("thx for the msg", "Alice Agent", "Jane");

    const call = generateTextMock.mock.calls[0][0];
    expect(call.system).toContain("Open the reply by addressing the customer by name: Jane.");
  });

  it("falls back to a generic greeting instruction when no customer name is known", async () => {
    await polishReply("thx for the msg", "Alice Agent", null);

    const call = generateTextMock.mock.calls[0][0];
    expect(call.system).toContain("Open the reply with a friendly greeting.");
    expect(call.system).not.toContain("addressing the customer by name");
  });

  it("throws when GEMINI_API_KEY is not configured", async () => {
    const original = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      await expect(polishReply("thx for the msg", "Alice Agent", null)).rejects.toThrow(
        "GEMINI_API_KEY environment variable is required",
      );
    } finally {
      process.env.GEMINI_API_KEY = original;
    }
  });

  it("trims whitespace from the model's output before signing", async () => {
    generateTextMock.mockImplementationOnce(async (_options) => ({ text: "  Sure thing!  \n" }));

    const result = await polishReply("thx", "Alice Agent", null);

    expect(result).toBe("Sure thing!\n\n— Alice Agent\nhttps://codewithmosh.com");
  });
});
