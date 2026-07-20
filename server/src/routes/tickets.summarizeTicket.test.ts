import { beforeAll, beforeEach, describe, expect, it, mock } from "bun:test";
import { ReplySenderType } from "../generated/prisma/client";

const generateTextMock = mock(async (_options: { system: string; prompt: string }) => ({
  text: "Customer is waiting on a delayed order; no reply sent yet.",
}));

mock.module("ai", () => ({ generateText: generateTextMock }));

let summarizeTicket: typeof import("./tickets").summarizeTicket;

beforeAll(async () => {
  ({ summarizeTicket } = await import("./tickets"));
});

beforeEach(() => {
  generateTextMock.mockClear();
});

const ticket = {
  subject: "Where is my order?",
  body: "Hi, I ordered last week and it still hasn't arrived.",
  fromName: "Jane Customer",
  fromEmail: "jane@example.com",
};

describe("summarizeTicket", () => {
  it("returns the model's trimmed summary", async () => {
    generateTextMock.mockImplementationOnce(async () => ({ text: "  A short summary.  \n" }));

    const result = await summarizeTicket(ticket, []);

    expect(result).toBe("A short summary.");
  });

  it("includes the ticket subject and original message in the transcript", async () => {
    await summarizeTicket(ticket, []);

    const call = generateTextMock.mock.calls[0][0];
    expect(call.prompt).toContain("Subject: Where is my order?");
    expect(call.prompt).toContain(
      "Customer (Jane Customer): Hi, I ordered last week and it still hasn't arrived.",
    );
  });

  it("includes each reply in the transcript, labeled by sender", async () => {
    await summarizeTicket(ticket, [
      { body: "We're looking into it.", senderType: ReplySenderType.agent, author: { name: "Alice Agent" } },
      { body: "Any update?", senderType: ReplySenderType.customer, author: { name: "Jane Customer" } },
    ]);

    const call = generateTextMock.mock.calls[0][0];
    expect(call.prompt).toContain("Agent (Alice Agent): We're looking into it.");
    expect(call.prompt).toContain("Customer (Jane Customer): Any update?");
  });

  it("falls back to the sender's email when there's no name on the ticket", async () => {
    await summarizeTicket({ ...ticket, fromName: null }, []);

    const call = generateTextMock.mock.calls[0][0];
    expect(call.prompt).toContain("Customer (jane@example.com):");
  });

  it("throws when GEMINI_API_KEY is not configured", async () => {
    const original = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      await expect(summarizeTicket(ticket, [])).rejects.toThrow(
        "GEMINI_API_KEY environment variable is required",
      );
    } finally {
      process.env.GEMINI_API_KEY = original;
    }
  });
});
