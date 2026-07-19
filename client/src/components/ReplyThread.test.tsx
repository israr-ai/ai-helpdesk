import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import axios from "axios";
import { ReplySenderType, TicketCategory } from "core";
import { renderWithQuery } from "@/test/renderWithQuery";
import type { Ticket } from "@/types/ticket";
import { ReplyThread } from "./ReplyThread";
import type { TicketReply } from "./ReplyForm";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const ticket: Ticket = {
  id: "1",
  subject: "Where is my order?",
  fromEmail: "jane@example.com",
  fromName: "Jane Customer",
  body: "Hi, I ordered last week and it still hasn't arrived.",
  status: "open",
  category: TicketCategory.refund_request,
  createdAt: "2026-02-20T00:00:00.000Z",
  updatedAt: "2026-02-21T00:00:00.000Z",
  assignedTo: null,
};

const replies: TicketReply[] = [
  {
    id: "r1",
    body: "Thanks for reaching out — looking into this now.",
    bodyHtml: "Thanks for reaching out — looking into this now.",
    senderType: ReplySenderType.agent,
    createdAt: "2026-02-20T01:00:00.000Z",
    author: { id: "u1", name: "Alice Agent" },
  },
];

function renderReplyThread(ticketOverride: Ticket = ticket) {
  return renderWithQuery(<ReplyThread ticket={ticketOverride} />);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReplyThread", () => {
  it("fetches replies for the given ticket", () => {
    mockedAxios.get.mockReturnValue(new Promise(() => {}));

    renderReplyThread(ticket);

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

  it("labels a customer reply distinctly from an agent reply", async () => {
    const customerReply: TicketReply = {
      id: "r2",
      body: "Any update on this?",
      bodyHtml: "Any update on this?",
      senderType: ReplySenderType.customer,
      createdAt: "2026-02-20T02:00:00.000Z",
      author: { id: "c1", name: "Jane Customer" },
    };
    mockedAxios.get.mockResolvedValue({ data: { replies: [...replies, customerReply] } });

    renderReplyThread();

    expect(await screen.findByText("Replies (2)")).toBeInTheDocument();
    const replyItem = screen.getByText("Any update on this?").closest("li")!;
    expect(within(replyItem).getByText("Jane Customer")).toBeInTheDocument();
    expect(within(replyItem).getByText("Customer")).toBeInTheDocument();
  });
});
