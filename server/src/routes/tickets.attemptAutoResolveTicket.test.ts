import { beforeAll, beforeEach, describe, expect, it, mock } from "bun:test";

const generateTextMock = mock(async (_options: { system: string; prompt: string }) => ({
  text: "Here's how to reset your password: go to the login page and click Forgot Password.",
}));

mock.module("ai", () => ({ generateText: generateTextMock }));

let attemptAutoResolveTicket: typeof import("./tickets").attemptAutoResolveTicket;

beforeAll(async () => {
  ({ attemptAutoResolveTicket } = await import("./tickets"));
});

beforeEach(() => {
  generateTextMock.mockClear();
});

const knowledgeBase = "## Refund Policy\n\n30-day money-back guarantee.";

describe("attemptAutoResolveTicket", () => {
  it("returns the model's trimmed resolution when it can confidently answer", async () => {
    generateTextMock.mockImplementationOnce(async () => ({ text: "  Here's the answer.  \n" }));

    const result = await attemptAutoResolveTicket("Forgot password", "I can't log in", knowledgeBase, "Jane");

    expect(result).toBe("Here's the answer.");
  });

  it("returns null when the model replies with the UNRESOLVED sentinel", async () => {
    generateTextMock.mockImplementationOnce(async () => ({ text: "UNRESOLVED" }));

    const result = await attemptAutoResolveTicket("Legal threat", "I'm suing you", knowledgeBase, "Jane");

    expect(result).toBeNull();
  });

  it("includes the knowledge base content in the system prompt", async () => {
    await attemptAutoResolveTicket("Refund", "I want a refund", knowledgeBase, "Jane");

    const call = generateTextMock.mock.calls[0][0];
    expect(call.system).toContain(knowledgeBase);
  });

  it("includes the subject and body in the prompt", async () => {
    await attemptAutoResolveTicket("Refund request", "I want my money back", knowledgeBase, "Jane");

    const call = generateTextMock.mock.calls[0][0];
    expect(call.prompt).toBe("Subject: Refund request\n\nI want my money back");
  });

  it("instructs the model to reply with the UNRESOLVED sentinel when it should escalate", async () => {
    await attemptAutoResolveTicket("Refund", "I want a refund", knowledgeBase, "Jane");

    const call = generateTextMock.mock.calls[0][0];
    expect(call.system).toContain("reply with exactly the single word UNRESOLVED and nothing else");
  });

  it("instructs the model to address the customer by name when one is known", async () => {
    await attemptAutoResolveTicket("Refund", "I want a refund", knowledgeBase, "Jane");

    const call = generateTextMock.mock.calls[0][0];
    expect(call.system).toContain("Open by addressing the customer by name: Jane.");
  });

  it("falls back to a generic greeting when no customer name is known", async () => {
    await attemptAutoResolveTicket("Refund", "I want a refund", knowledgeBase, null);

    const call = generateTextMock.mock.calls[0][0];
    expect(call.system).toContain("Open with a friendly greeting.");
  });

  it("instructs the model to sign off as Code with Mosh Support", async () => {
    await attemptAutoResolveTicket("Refund", "I want a refund", knowledgeBase, "Jane");

    const call = generateTextMock.mock.calls[0][0];
    expect(call.system).toContain('Code with Mosh Support');
  });

  it("returns null when generateText throws, instead of propagating the error", async () => {
    generateTextMock.mockImplementationOnce(async () => {
      throw new Error("rate limited");
    });

    const result = await attemptAutoResolveTicket("Refund", "I want a refund", knowledgeBase, "Jane");

    expect(result).toBeNull();
  });

  it("throws when GROQ_API_KEY is not configured", async () => {
    const original = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;

    try {
      await expect(attemptAutoResolveTicket("Hi", "hello", knowledgeBase, "Jane")).rejects.toThrow(
        "GROQ_API_KEY environment variable is required",
      );
    } finally {
      process.env.GROQ_API_KEY = original;
    }
  });
});
