import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { renderWithQuery } from "@/test/renderWithQuery";
import { DeleteUserDialog } from "./DeleteUserDialog";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const existingUser = { id: "user-1", name: "Ada Lovelace" };

function renderDialog(onSuccess = vi.fn(), onCancel = vi.fn()) {
  renderWithQuery(<DeleteUserDialog user={existingUser} onSuccess={onSuccess} onCancel={onCancel} />);
  return { onSuccess, onCancel };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("DeleteUserDialog", () => {
  it("renders cancel and delete buttons", () => {
    renderDialog();

    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete user" })).toBeInTheDocument();
  });

  it("calls onCancel without deleting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    const { onCancel } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(mockedAxios.delete).not.toHaveBeenCalled();
  });

  it("calls the delete API and onSuccess when confirmed", async () => {
    mockedAxios.delete.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    const { onSuccess } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Delete user" }));

    await waitFor(() => expect(mockedAxios.delete).toHaveBeenCalledWith("/api/users/user-1"));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it("shows the server error message when the delete fails", async () => {
    mockedAxios.isAxiosError.mockReturnValue(true);
    mockedAxios.delete.mockRejectedValue({
      response: { data: { error: "Admin accounts cannot be deleted" } },
    });
    const user = userEvent.setup();
    const { onSuccess } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Delete user" }));

    expect(await screen.findByText("Admin accounts cannot be deleted")).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("shows a fallback error message when the delete fails without a specific message", async () => {
    mockedAxios.isAxiosError.mockReturnValue(false);
    mockedAxios.delete.mockRejectedValue(new Error("Network error"));
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "Delete user" }));

    expect(await screen.findByText("Could not delete user")).toBeInTheDocument();
  });

  it("disables both buttons and shows a pending label while deleting", async () => {
    let resolveDelete!: (value: unknown) => void;
    mockedAxios.delete.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = resolve;
        }),
    );
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "Delete user" }));

    expect(await screen.findByRole("button", { name: "Deleting..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    resolveDelete({ data: {} });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Delete user" })).not.toBeDisabled(),
    );
  });
});
