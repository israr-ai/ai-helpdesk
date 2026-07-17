import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { TicketCategory } from "core";
import { renderWithQuery } from "@/test/renderWithQuery";
import { TicketsTable, type TicketRow } from "./TicketsTable";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const orderTicket: TicketRow = {
  id: "1",
  subject: "Where is my order?",
  fromEmail: "jane@example.com",
  fromName: "Jane Customer",
  status: "open",
  category: TicketCategory.refund_request,
  createdAt: "2026-02-20T00:00:00.000Z",
};

const anonymousTicket: TicketRow = {
  id: "2",
  subject: "General enquiry",
  fromEmail: "john@example.com",
  fromName: null,
  status: "resolved",
  category: null,
  createdAt: "2026-01-15T00:00:00.000Z",
};

describe("TicketsTable", () => {
  it("shows skeleton rows while the tickets query is pending", () => {
    mockedAxios.get.mockReturnValue(new Promise(() => {}));

    renderWithQuery(<TicketsTable />);

    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(1 + 5);
    document.querySelectorAll('[data-slot="skeleton"]').forEach((el) => {
      expect(el).toBeInTheDocument();
    });
  });

  it("renders a row per ticket with subject, sender, status, and category", async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [orderTicket], total: 1 } });

    renderWithQuery(<TicketsTable />);

    expect(await screen.findByText("Where is my order?")).toBeInTheDocument();

    const row = screen.getByText("Where is my order?").closest("tr")!;
    expect(within(row).getByText("Jane Customer")).toBeInTheDocument();
    expect(within(row).getByText("jane@example.com")).toBeInTheDocument();
    expect(within(row).getByText("open")).toBeInTheDocument();
    expect(within(row).getByText("Refund Request")).toBeInTheDocument();
    expect(
      within(row).getByText(new Date(orderTicket.createdAt).toLocaleDateString()),
    ).toBeInTheDocument();

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/tickets", {
      params: { page: 1, pageSize: 10, sortBy: "createdAt", sortOrder: "desc" },
    });
  });

  it('shows "—" for a null sender name and a null category', async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [anonymousTicket], total: 1 } });

    renderWithQuery(<TicketsTable />);

    const row = (await screen.findByText("General enquiry")).closest("tr")!;
    expect(within(row).getAllByText("—")).toHaveLength(2);
    expect(within(row).getByText("resolved")).toBeInTheDocument();
  });

  it("renders tickets in the order returned by the API", async () => {
    mockedAxios.get.mockResolvedValue({
      data: { tickets: [orderTicket, anonymousTicket], total: 2 },
    });

    renderWithQuery(<TicketsTable />);
    await screen.findByText(orderTicket.subject);

    const rows = screen.getAllByRole("row").slice(1);
    expect(within(rows[0]).getByText(orderTicket.subject)).toBeInTheDocument();
    expect(within(rows[1]).getByText(anonymousTicket.subject)).toBeInTheDocument();
  });

  it("shows an empty state when there are no tickets", async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [], total: 0 } });

    renderWithQuery(<TicketsTable />);

    expect(await screen.findByText("No tickets found.")).toBeInTheDocument();
  });

  it("shows an error alert and hides the table when the query fails", async () => {
    mockedAxios.get.mockRejectedValue(new Error("Network error"));

    renderWithQuery(<TicketsTable />);

    expect(await screen.findByText("Could not load tickets.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("requests server-side sorting when a sortable header is clicked", async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [orderTicket], total: 1 } });
    const user = userEvent.setup();

    renderWithQuery(<TicketsTable />);
    await screen.findByText(orderTicket.subject);

    await user.click(screen.getByRole("button", { name: /subject/i }));

    expect(mockedAxios.get).toHaveBeenLastCalledWith("/api/tickets", {
      params: { page: 1, pageSize: 10, sortBy: "subject", sortOrder: "asc" },
    });

    await user.click(screen.getByRole("button", { name: /subject/i }));

    expect(mockedAxios.get).toHaveBeenLastCalledWith("/api/tickets", {
      params: { page: 1, pageSize: 10, sortBy: "subject", sortOrder: "desc" },
    });
  });

  it("requests server-side sorting when the Sender header is clicked", async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [orderTicket], total: 1 } });
    const user = userEvent.setup();

    renderWithQuery(<TicketsTable />);
    await screen.findByText(orderTicket.subject);

    await user.click(screen.getByRole("button", { name: /sender/i }));

    expect(mockedAxios.get).toHaveBeenLastCalledWith("/api/tickets", {
      params: { page: 1, pageSize: 10, sortBy: "fromName", sortOrder: "asc" },
    });
  });

  it("requests tickets filtered by status when the status filter changes", async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [orderTicket], total: 1 } });
    const user = userEvent.setup();

    renderWithQuery(<TicketsTable />);
    await screen.findByText(orderTicket.subject);

    await user.selectOptions(screen.getByDisplayValue("All Statuses"), "resolved");

    await waitFor(() =>
      expect(mockedAxios.get).toHaveBeenLastCalledWith("/api/tickets", {
        params: {
          page: 1,
          pageSize: 10,
          sortBy: "createdAt",
          sortOrder: "desc",
          status: "resolved",
        },
      }),
    );
  });

  it('requests uncategorized tickets when the category filter is set to "Uncategorized"', async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [orderTicket], total: 1 } });
    const user = userEvent.setup();

    renderWithQuery(<TicketsTable />);
    await screen.findByText(orderTicket.subject);

    await user.selectOptions(screen.getByDisplayValue("All Categories"), "uncategorized");

    await waitFor(() =>
      expect(mockedAxios.get).toHaveBeenLastCalledWith("/api/tickets", {
        params: {
          page: 1,
          pageSize: 10,
          sortBy: "createdAt",
          sortOrder: "desc",
          category: "uncategorized",
        },
      }),
    );
  });

  it("debounces the sender search before requesting", async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [orderTicket], total: 1 } });
    const user = userEvent.setup();

    renderWithQuery(<TicketsTable />);
    await screen.findByText(orderTicket.subject);

    await user.type(screen.getByPlaceholderText(/search tickets/i), "jane");

    await waitFor(
      () =>
        expect(mockedAxios.get).toHaveBeenLastCalledWith("/api/tickets", {
          params: { page: 1, pageSize: 10, sortBy: "createdAt", sortOrder: "desc", sender: "jane" },
        }),
      { timeout: 1000 },
    );
  });

  it("shows the current page and disables Previous on the first page", async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [orderTicket], total: 25 } });

    renderWithQuery(<TicketsTable />);
    await screen.findByText(orderTicket.subject);

    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /previous/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /next/i })).toBeEnabled();
  });

  it("requests the next page when Next is clicked, and resets to page 1 on filter change", async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [orderTicket], total: 25 } });
    const user = userEvent.setup();

    renderWithQuery(<TicketsTable />);
    await screen.findByText(orderTicket.subject);

    await user.click(screen.getByRole("button", { name: /next/i }));

    expect(mockedAxios.get).toHaveBeenLastCalledWith("/api/tickets", {
      params: { page: 2, pageSize: 10, sortBy: "createdAt", sortOrder: "desc" },
    });
    await waitFor(() => expect(screen.getByText("Page 2 of 3")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /previous/i })).toBeEnabled();

    await user.selectOptions(screen.getByDisplayValue("All Statuses"), "resolved");

    await waitFor(() =>
      expect(mockedAxios.get).toHaveBeenLastCalledWith("/api/tickets", {
        params: {
          page: 1,
          pageSize: 10,
          sortBy: "createdAt",
          sortOrder: "desc",
          status: "resolved",
        },
      }),
    );
  });

  it("disables Next on the last page", async () => {
    mockedAxios.get.mockResolvedValue({ data: { tickets: [orderTicket], total: 5 } });

    renderWithQuery(<TicketsTable />);
    await screen.findByText(orderTicket.subject);

    expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /next/i })).toBeDisabled();
  });
});
