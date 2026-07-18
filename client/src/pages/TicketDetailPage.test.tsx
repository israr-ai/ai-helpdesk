import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { ReplySenderType, TicketCategory } from "core";
import { renderWithQuery } from "@/test/renderWithQuery";
import type { Ticket } from "@/types/ticket";
import { TicketDetailPage } from "./TicketDetailPage";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

function renderTicketDetailPage(id = "1") {
  return renderWithQuery(<TicketDetailPage />, { path: "/tickets/:id", route: `/tickets/${id}` });
}

const assignees = [
  { id: "u1", name: "Alice Agent" },
  { id: "u2", name: "Bob Agent" },
];

const ticket: Ticket = {
  id: "1",
  subject: "Where is my order?",
  body: "Hi, I ordered last week and it still hasn't arrived.",
  fromEmail: "jane@example.com",
  fromName: "Jane Customer",
  status: "open",
  category: TicketCategory.refund_request,
  createdAt: "2026-02-20T00:00:00.000Z",
  updatedAt: "2026-02-21T00:00:00.000Z",
  assignedTo: null,
};

const replies = [
  {
    id: "r1",
    body: "Thanks for reaching out — looking into this now.",
    senderType: ReplySenderType.agent,
    createdAt: "2026-02-20T01:00:00.000Z",
    author: { id: "u1", name: "Alice Agent" },
  },
];

function mockGet(
  overrides: {
    ticket?: typeof ticket | Promise<never>;
    replies?: typeof replies | Promise<never>;
  } = {},
) {
  mockedAxios.get.mockImplementation((url: string) => {
    if (url === "/api/tickets/assignees") return Promise.resolve({ data: { assignees } });
    if (url === "/api/tickets/1/replies") {
      const value = overrides.replies ?? [];
      return value instanceof Promise ? value : Promise.resolve({ data: { replies: value } });
    }
    if (url === "/api/tickets/1") {
      const value = overrides.ticket ?? ticket;
      return value instanceof Promise ? value : Promise.resolve({ data: { ticket: value } });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TicketDetailPage", () => {
  it("shows a skeleton while the ticket query is pending", () => {
    mockGet({ ticket: new Promise(() => {}) });

    renderTicketDetailPage();

    expect(document.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();
  });

  it("shows an error alert when the ticket query fails", async () => {
    mockedAxios.get.mockImplementation((url: string) => {
      if (url === "/api/tickets/assignees") return Promise.resolve({ data: { assignees } });
      return Promise.reject(new Error("Network error"));
    });

    renderTicketDetailPage();

    expect(await screen.findByText("Could not load this ticket.")).toBeInTheDocument();
  });

  it("renders the ticket's subject, status, category, sender, and body", async () => {
    mockGet();

    renderTicketDetailPage();

    expect(await screen.findByText("Where is my order?")).toBeInTheDocument();
    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(screen.getByText("Refund Request")).toBeInTheDocument();
    expect(screen.getByText("jane@example.com")).toBeInTheDocument();
    expect(screen.getByText(ticket.body)).toBeInTheDocument();
    expect(mockedAxios.get).toHaveBeenCalledWith("/api/tickets/1");
  });

  it('shows "Uncategorized" when the ticket has no category', async () => {
    mockGet({ ticket: { ...ticket, category: null } });

    renderTicketDetailPage();

    expect(await screen.findByText("Uncategorized")).toBeInTheDocument();
  });

  it('defaults the assignee select to "Unassigned" when no one is assigned', async () => {
    mockGet();

    renderTicketDetailPage();

    expect(await screen.findByDisplayValue("Unassigned")).toBeInTheDocument();
  });

  it("lists all fetched assignees as options", async () => {
    mockGet();

    renderTicketDetailPage();

    await screen.findByDisplayValue("Unassigned");
    expect(await screen.findByRole("option", { name: "Alice Agent" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Bob Agent" })).toBeInTheDocument();
  });

  it("shows the current assignee's name when the ticket is already assigned", async () => {
    mockGet({ ticket: { ...ticket, assignedTo: assignees[0] } });

    renderTicketDetailPage();

    expect(await screen.findByDisplayValue("Alice Agent")).toBeInTheDocument();
  });

  it("PATCHes the new assignee when a name is selected, and reflects the response", async () => {
    mockGet();
    mockedAxios.patch.mockResolvedValue({
      data: { ticket: { ...ticket, assignedTo: assignees[0] } },
    });
    const user = userEvent.setup();

    renderTicketDetailPage();
    await screen.findByDisplayValue("Unassigned");
    await screen.findByRole("option", { name: "Alice Agent" });

    await user.selectOptions(screen.getByDisplayValue("Unassigned"), "u1");

    expect(mockedAxios.patch).toHaveBeenCalledWith("/api/tickets/1/assignee", {
      assignedToId: "u1",
    });
    await waitFor(() => expect(screen.getByDisplayValue("Alice Agent")).toBeInTheDocument());
  });

  it("PATCHes a null assignee when set back to Unassigned", async () => {
    mockGet({ ticket: { ...ticket, assignedTo: assignees[0] } });
    mockedAxios.patch.mockResolvedValue({ data: { ticket: { ...ticket, assignedTo: null } } });
    const user = userEvent.setup();

    renderTicketDetailPage();
    await screen.findByDisplayValue("Alice Agent");

    await user.selectOptions(screen.getByDisplayValue("Alice Agent"), "");

    expect(mockedAxios.patch).toHaveBeenCalledWith("/api/tickets/1/assignee", {
      assignedToId: null,
    });
    await waitFor(() => expect(screen.getByDisplayValue("Unassigned")).toBeInTheDocument());
  });

  it("disables the assignee select while the assignment is in flight", async () => {
    mockGet();
    mockedAxios.patch.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();

    renderTicketDetailPage();
    await screen.findByDisplayValue("Unassigned");
    await screen.findByRole("option", { name: "Alice Agent" });

    const assigneeSelect = screen.getByDisplayValue("Unassigned");
    await user.selectOptions(assigneeSelect, "u1");

    expect(assigneeSelect).toBeDisabled();
  });

  it("PATCHes the new status when changed, and reflects the response", async () => {
    mockGet();
    mockedAxios.patch.mockResolvedValue({
      data: { ticket: { ...ticket, status: "resolved" as const } },
    });
    const user = userEvent.setup();

    renderTicketDetailPage();
    await screen.findByDisplayValue("Open");

    await user.selectOptions(screen.getByDisplayValue("Open"), "resolved");

    expect(mockedAxios.patch).toHaveBeenCalledWith("/api/tickets/1/status", {
      status: "resolved",
    });
    await waitFor(() => expect(screen.getByDisplayValue("Resolved")).toBeInTheDocument());
  });

  it("disables the status select while the update is in flight", async () => {
    mockGet();
    mockedAxios.patch.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();

    renderTicketDetailPage();
    const statusSelect = await screen.findByDisplayValue("Open");

    await user.selectOptions(statusSelect, "resolved");

    expect(statusSelect).toBeDisabled();
  });

  it("PATCHes the new category when changed, and reflects the response", async () => {
    mockGet();
    mockedAxios.patch.mockResolvedValue({
      data: { ticket: { ...ticket, category: TicketCategory.technical_question } },
    });
    const user = userEvent.setup();

    renderTicketDetailPage();
    await screen.findByDisplayValue("Refund Request");

    await user.selectOptions(
      screen.getByDisplayValue("Refund Request"),
      TicketCategory.technical_question,
    );

    expect(mockedAxios.patch).toHaveBeenCalledWith("/api/tickets/1/category", {
      category: TicketCategory.technical_question,
    });
    await waitFor(() =>
      expect(screen.getByDisplayValue("Technical Question")).toBeInTheDocument(),
    );
  });

  it("PATCHes a null category when set back to Uncategorized", async () => {
    mockGet();
    mockedAxios.patch.mockResolvedValue({ data: { ticket: { ...ticket, category: null } } });
    const user = userEvent.setup();

    renderTicketDetailPage();
    await screen.findByDisplayValue("Refund Request");

    await user.selectOptions(screen.getByDisplayValue("Refund Request"), "");

    expect(mockedAxios.patch).toHaveBeenCalledWith("/api/tickets/1/category", {
      category: null,
    });
    await waitFor(() => expect(screen.getByDisplayValue("Uncategorized")).toBeInTheDocument());
  });

  it("disables the category select while the update is in flight", async () => {
    mockGet();
    mockedAxios.patch.mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();

    renderTicketDetailPage();
    const categorySelect = await screen.findByDisplayValue("Refund Request");

    await user.selectOptions(categorySelect, TicketCategory.technical_question);

    expect(categorySelect).toBeDisabled();
  });
});
