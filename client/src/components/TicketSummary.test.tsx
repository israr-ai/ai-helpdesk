import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { TicketCategory } from "core";
import type { Ticket } from "@/types/ticket";
import { TicketSummary } from "./TicketSummary";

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
});

describe("TicketSummary", () => {
  it("renders the subject, sender, dates, and message body", () => {
    render(<TicketSummary ticket={ticket} />);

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
    render(<TicketSummary ticket={{ ...ticket, fromName: null }} />);

    expect(screen.getByText("From jane@example.com")).toBeInTheDocument();
  });
});
