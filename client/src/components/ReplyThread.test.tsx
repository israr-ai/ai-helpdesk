import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import axios from "axios";
import { ReplySenderType } from "core";
import { renderWithQuery } from "@/test/renderWithQuery";
import { ReplyThread } from "./ReplyThread";
import type { TicketReply } from "./ReplyForm";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const replies: TicketReply[] = [
  {
    id: "r1",
    body: "Thanks for reaching out — looking into this now.",
    senderType: ReplySenderType.agent,
    createdAt: "2026-02-20T01:00:00.000Z",
    author: { id: "u1", name: "Alice Agent" },
  },
];

function renderReplyThread(ticket = { id: "1" }) {
  return renderWithQuery(<ReplyThread ticket={ticket} />);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReplyThread", () => {
  it("fetches replies for the given ticket", () => {
    mockedAxios.get.mockReturnValue(new Promise(() => {}));

    renderReplyThread({ id: "1" });

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/tickets/1/replies");
  });

  it("shows a skeleton while the replies query is pending", () => {
    mockedAxios.get.mockReturnValue(new Promise(() => {}));

    renderReplyThread();

    expect(document.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();
  });

  it('shows "No replies yet." when the ticket has no replies', async () => {
    mockedAxios.get.mockResolvedValue({ data: { replies: [] } });

    renderReplyThread();

    expect(await screen.findByText("No replies yet.")).toBeInTheDocument();
  });

  it("renders the reply thread with author, timestamp, and body", async () => {
    mockedAxios.get.mockResolvedValue({ data: { replies } });

    renderReplyThread();

    expect(await screen.findByText("Replies (1)")).toBeInTheDocument();
    const replyItem = screen
      .getByText("Thanks for reaching out — looking into this now.")
      .closest("li")!;
    expect(within(replyItem).getByText("Alice Agent")).toBeInTheDocument();
    expect(within(replyItem).getByText("Agent")).toBeInTheDocument();
    expect(
      within(replyItem).getByText(new Date(replies[0].createdAt).toLocaleString()),
    ).toBeInTheDocument();
  });
});
