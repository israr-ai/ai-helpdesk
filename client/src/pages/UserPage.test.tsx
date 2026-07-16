import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";

import userEvent from "@testing-library/user-event";
import axios from "axios";
import { Role } from "core";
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
    role: Role.admin,
    createdAt: "2026-01-15T00:00:00.000Z",
  },
  {
    id: "2",
    name: "Grace Hopper",
    email: "grace@example.com",
    role: Role.agent,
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
    expect(within(adaRow).getByText(Role.admin)).toBeInTheDocument();
    expect(
      within(adaRow).getByText(new Date(users[0].createdAt).toLocaleDateString()),
    ).toBeInTheDocument();

    const graceRow = screen.getByText("Grace Hopper").closest("tr")!;
    expect(within(graceRow).getByText("grace@example.com")).toBeInTheDocument();
    expect(within(graceRow).getByText(Role.agent)).toBeInTheDocument();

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

  describe("Create user dialog", () => {
    it("shows the dialog when the Create user button is clicked", async () => {
      mockedAxios.get.mockResolvedValue({ data: { users: [] } });
      const user = userEvent.setup();
      renderUserPage();

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Create user" }));

      expect(await screen.findByRole("dialog")).toBeInTheDocument();
      expect(screen.getByText("Add a new agent account.")).toBeInTheDocument();
    });

    it("hides the dialog when clicking outside", async () => {
      mockedAxios.get.mockResolvedValue({ data: { users: [] } });
      const user = userEvent.setup();
      renderUserPage();

      await user.click(screen.getByRole("button", { name: "Create user" }));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();

      const overlay = document.querySelector('[data-slot="dialog-overlay"]');
      expect(overlay).not.toBeNull();
      await user.click(overlay as Element);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("hides the dialog when pressing Escape", async () => {
      mockedAxios.get.mockResolvedValue({ data: { users: [] } });
      const user = userEvent.setup();
      renderUserPage();

      await user.click(screen.getByRole("button", { name: "Create user" }));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();

      await user.keyboard("{Escape}");

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("Delete user dialog", () => {
    it("disables the delete button for admin users", async () => {
      mockedAxios.get.mockResolvedValue({ data: { users } });
      renderUserPage();

      await screen.findByText("Ada Lovelace");

      expect(screen.getByRole("button", { name: "Delete Ada Lovelace" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Delete Grace Hopper" })).not.toBeDisabled();
    });

    it("shows a confirmation dialog when the delete button is clicked", async () => {
      mockedAxios.get.mockResolvedValue({ data: { users } });
      const user = userEvent.setup();
      renderUserPage();

      await screen.findByText("Grace Hopper");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Delete Grace Hopper" }));

      expect(await screen.findByRole("dialog")).toBeInTheDocument();
      expect(screen.getByText("Are you sure you want to delete Grace Hopper?")).toBeInTheDocument();
    });

    it("hides the dialog without deleting when Cancel is clicked", async () => {
      mockedAxios.get.mockResolvedValue({ data: { users } });
      const user = userEvent.setup();
      renderUserPage();

      await screen.findByText("Grace Hopper");
      await user.click(screen.getByRole("button", { name: "Delete Grace Hopper" }));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(mockedAxios.delete).not.toHaveBeenCalled();
    });
  });

  describe("Edit user dialog", () => {
    it("shows the dialog pre-filled with the row's user when the edit button is clicked", async () => {
      mockedAxios.get.mockResolvedValue({ data: { users } });
      const user = userEvent.setup();
      renderUserPage();

      await screen.findByText("Ada Lovelace");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Edit Ada Lovelace" }));

      expect(await screen.findByRole("dialog")).toBeInTheDocument();
      expect(screen.getByLabelText("Name")).toHaveValue("Ada Lovelace");
      expect(screen.getByLabelText("Email")).toHaveValue("ada@example.com");
    });

    it("hides the dialog when clicking outside", async () => {
      mockedAxios.get.mockResolvedValue({ data: { users } });
      const user = userEvent.setup();
      renderUserPage();

      await screen.findByText("Ada Lovelace");
      await user.click(screen.getByRole("button", { name: "Edit Ada Lovelace" }));
      expect(await screen.findByRole("dialog")).toBeInTheDocument();

      const overlay = document.querySelector('[data-slot="dialog-overlay"]');
      expect(overlay).not.toBeNull();
      await user.click(overlay as Element);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
