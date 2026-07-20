import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { TicketCategory } from "core";
import { renderWithQuery } from "@/test/renderWithQuery";
import type { Ticket } from "@/types/ticket";
import { TicketSummary } from "./TicketSummary";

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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TicketSummary", () => {
  it("renders the subject, sender, dates, and message body", () => {
    renderWithQuery(<TicketSummary ticket={ticket} />);

    expect(screen.getByText("Where is my order?")).toBeInTheDocument();
    expect(screen.getByText("jane@example.com")).toBeInTheDocument();
    expect(
      screen.getByText(`Created: ${new Date(ticket.createdAt).toLocaleString()}`),
    ).toBeInTheDocument();
    expect(
      screen.getByText(`Updated: ${new Date(ticket.updatedAt).toLocaleString()}`),
    ).toBeInTheDocument();
    expect(screen.getByText("From Jane Customer")).toBeInTheDocument();
    expect(screen.getByText(ticket.body)).toBeInTheDocument();
  });

  it("falls back to the sender's email in the message byline when there's no name", () => {
    renderWithQuery(<TicketSummary ticket={{ ...ticket, fromName: null }} />);

    expect(screen.getByText("From jane@example.com")).toBeInTheDocument();
  });

  it("renders a Summarize button below the message", () => {
    renderWithQuery(<TicketSummary ticket={ticket} />);

    expect(screen.getByRole("button", { name: "Summarize" })).toBeInTheDocument();
  });

  it("requests a summary and displays it when Summarize is clicked", async () => {
    mockedAxios.post.mockResolvedValue({
      data: { summary: "Customer is waiting on a delayed order; no reply sent yet." },
    });
    const user = userEvent.setup();
    renderWithQuery(<TicketSummary ticket={ticket} />);

    await user.click(screen.getByRole("button", { name: "Summarize" }));

    expect(mockedAxios.post).toHaveBeenCalledWith("/api/tickets/1/summary");
    expect(
      await screen.findByText("Customer is waiting on a delayed order; no reply sent yet."),
    ).toBeInTheDocument();
  });

  it("re-requests a fresh summary on every click", async () => {
    mockedAxios.post
      .mockResolvedValueOnce({ data: { summary: "First summary." } })
      .mockResolvedValueOnce({ data: { summary: "Second summary." } });
    const user = userEvent.setup();
    renderWithQuery(<TicketSummary ticket={ticket} />);

    await user.click(screen.getByRole("button", { name: "Summarize" }));
    expect(await screen.findByText("First summary.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Summarize" }));
    await waitFor(() => expect(mockedAxios.post).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Second summary.")).toBeInTheDocument();
    expect(screen.queryByText("First summary.")).not.toBeInTheDocument();
  });

  it("shows an error message when summarizing fails", async () => {
    mockedAxios.post.mockRejectedValue(new Error("network error"));
    const user = userEvent.setup();
    renderWithQuery(<TicketSummary ticket={ticket} />);

    await user.click(screen.getByRole("button", { name: "Summarize" }));

    expect(
      await screen.findByText("Couldn't summarize this ticket. Please try again."),
    ).toBeInTheDocument();
  });
});
