import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReplySenderType, TicketCategory } from "core";
import type { Ticket } from "@/types/ticket";
import { ReplyForm, type TicketReply } from "./ReplyForm";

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

const existingReply: TicketReply = {
  id: "r1",
  body: "Thanks for reaching out — looking into this now.",
  bodyHtml: "Thanks for reaching out — looking into this now.",
  senderType: ReplySenderType.agent,
  createdAt: "2026-02-20T01:00:00.000Z",
  author: { id: "u1", name: "Alice Agent" },
};

function renderReplyForm(ticketOverride: Ticket = ticket, initialReplies: TicketReply[] = []) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(["ticket-replies", ticketOverride.id], initialReplies);

  render(
    <QueryClientProvider client={queryClient}>
      <ReplyForm ticket={ticketOverride} />
    </QueryClientProvider>,
  );

  return { queryClient };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ReplyForm", () => {
  it("renders the label, textarea, and submit button", () => {
    renderReplyForm();

    expect(screen.getByLabelText("Add a reply")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Write a reply...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send reply" })).toBeInTheDocument();
  });

  it("disables the submit button when there is no reply", async () => {
    const user = userEvent.setup();
    renderReplyForm();

    expect(screen.getByRole("button", { name: "Send reply" })).toBeDisabled();

    await user.type(screen.getByPlaceholderText("Write a reply..."), "Hi");
    expect(screen.getByRole("button", { name: "Send reply" })).not.toBeDisabled();

    await user.clear(screen.getByPlaceholderText("Write a reply..."));
    expect(screen.getByRole("button", { name: "Send reply" })).toBeDisabled();
  });

  it("POSTs the reply body to the ticket's replies endpoint", async () => {
    mockedAxios.post.mockResolvedValue({
      data: {
        reply: {
          id: "r2",
          body: "We shipped a replacement today.",
          senderType: ReplySenderType.agent,
          createdAt: "2026-02-22T00:00:00.000Z",
          author: { id: "u1", name: "Alice Agent" },
        },
      },
    });
    const user = userEvent.setup();
    renderReplyForm();

    await user.type(
      screen.getByPlaceholderText("Write a reply..."),
      "We shipped a replacement today.",
    );
    await user.click(screen.getByRole("button", { name: "Send reply" }));

    await waitFor(() =>
      expect(mockedAxios.post).toHaveBeenCalledWith("/api/tickets/1/replies", {
        body: "We shipped a replacement today.",
      }),
    );
  });

  it("prepends the new reply to the ticket-replies cache and clears the textarea", async () => {
    const newReply: TicketReply = {
      id: "r2",
      body: "We shipped a replacement today.",
      bodyHtml: "We shipped a replacement today.",
      senderType: ReplySenderType.agent,
      createdAt: "2026-02-22T00:00:00.000Z",
      author: { id: "u1", name: "Alice Agent" },
    };
    mockedAxios.post.mockResolvedValue({ data: { reply: newReply } });
    const user = userEvent.setup();
    const { queryClient } = renderReplyForm(ticket, [existingReply]);

    await user.type(
      screen.getByPlaceholderText("Write a reply..."),
      "We shipped a replacement today.",
    );
    await user.click(screen.getByRole("button", { name: "Send reply" }));

    await waitFor(() =>
      expect(queryClient.getQueryData(["ticket-replies", "1"])).toEqual([
        newReply,
        existingReply,
      ]),
    );
    expect(screen.getByPlaceholderText("Write a reply...")).toHaveValue("");
  });

  it("disables the submit button and shows a pending label while submitting", async () => {
    let resolvePost!: (value: unknown) => void;
    mockedAxios.post.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        }),
    );
    const user = userEvent.setup();
    renderReplyForm();

    await user.type(screen.getByPlaceholderText("Write a reply..."), "Working on it.");
    await user.click(screen.getByRole("button", { name: "Send reply" }));

    expect(await screen.findByRole("button", { name: "Sending..." })).toBeDisabled();

    resolvePost({
      data: {
        reply: {
          id: "r2",
          body: "Working on it.",
          senderType: ReplySenderType.agent,
          createdAt: "2026-02-22T00:00:00.000Z",
          author: { id: "u1", name: "Alice Agent" },
        },
      },
    });
    await waitFor(() =>
      expect(screen.getByPlaceholderText("Write a reply...")).toHaveValue(""),
    );
    expect(screen.getByRole("button", { name: "Send reply" })).toBeDisabled();
  });
});
