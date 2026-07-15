import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import axios from "axios";
import { renderWithQuery } from "@/test/renderWithQuery";
import { UserPage } from "./UserPage";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

function renderUserPage() {
  return renderWithQuery(<UserPage />);
}

const users = [
  {
    id: "1",
    name: "Ada Lovelace",
    email: "ada@example.com",
    role: "admin" as const,
    createdAt: "2026-01-15T00:00:00.000Z",
  },
  {
    id: "2",
    name: "Grace Hopper",
    email: "grace@example.com",
    role: "agent" as const,
    createdAt: "2026-02-20T00:00:00.000Z",
  },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("UserPage", () => {
  it("shows skeleton rows while the users query is pending", () => {
    mockedAxios.get.mockReturnValue(new Promise(() => {}));

    renderUserPage();

    expect(screen.getByRole("heading", { name: "Users" })).toBeInTheDocument();
    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(1 + 5);
    document.querySelectorAll('[data-slot="skeleton"]').forEach((el) => {
      expect(el).toBeInTheDocument();
    });
  });

  it("renders a row per user once the query resolves", async () => {
    mockedAxios.get.mockResolvedValue({ data: { users } });

    renderUserPage();

    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();

    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(1 + users.length);

    const adaRow = screen.getByText("Ada Lovelace").closest("tr")!;
    expect(within(adaRow).getByText("ada@example.com")).toBeInTheDocument();
    expect(within(adaRow).getByText("admin")).toBeInTheDocument();
    expect(
      within(adaRow).getByText(new Date(users[0].createdAt).toLocaleDateString()),
    ).toBeInTheDocument();

    const graceRow = screen.getByText("Grace Hopper").closest("tr")!;
    expect(within(graceRow).getByText("grace@example.com")).toBeInTheDocument();
    expect(within(graceRow).getByText("agent")).toBeInTheDocument();

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/users");
  });

  it("shows an empty state when there are no users", async () => {
    mockedAxios.get.mockResolvedValue({ data: { users: [] } });

    renderUserPage();

    expect(await screen.findByText("No users found.")).toBeInTheDocument();
  });

  it("shows an error message and hides the table when the query fails", async () => {
    mockedAxios.get.mockRejectedValue(new Error("Network error"));

    renderUserPage();

    expect(await screen.findByText("Could not load users.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
