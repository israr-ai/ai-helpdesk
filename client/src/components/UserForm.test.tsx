import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axios from "axios";
import { Role } from "core";
import { renderWithQuery } from "@/test/renderWithQuery";
import { UserForm } from "./UserForm";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

const existingUser = {
  id: "user-1",
  name: "Ada Lovelace",
  email: "ada@example.com",
  role: Role.agent,
};

function renderForm(onSuccess = vi.fn()) {
  renderWithQuery(<UserForm onSuccess={onSuccess} />);
  return { onSuccess };
}

function renderEditForm(onSuccess = vi.fn()) {
  renderWithQuery(<UserForm user={existingUser} onSuccess={onSuccess} />);
  return { onSuccess };
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Name"), "Ada Lovelace");
  await user.type(screen.getByLabelText("Email"), "ada@example.com");
  await user.type(screen.getByLabelText("Password"), "password123");
  await user.selectOptions(screen.getByLabelText("Role"), Role.agent);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("UserForm (create mode)", () => {
  it("renders the name, email, and password fields", () => {
    renderForm();

    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByLabelText("Role")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create user" })).toBeInTheDocument();
  });

  it("shows validation errors and does not submit when fields are empty", async () => {
    const user = userEvent.setup();
    const { onSuccess } = renderForm();

    await user.click(screen.getByRole("button", { name: "Create user" }));

    expect(
      await screen.findByText("Name must be at least 3 characters"),
    ).toBeInTheDocument();
    expect(screen.getByText("Please enter a valid email address")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
    expect(screen.getByText("Please select a role")).toBeInTheDocument();
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("submits the form and calls onSuccess when the API call succeeds", async () => {
    mockedAxios.post.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    const { onSuccess } = renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create user" }));

    await waitFor(() =>
      expect(mockedAxios.post).toHaveBeenCalledWith("/api/users", {
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: "password123",
        role: Role.agent,
      }),
    );
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it("resets the fields after a successful submission", async () => {
    mockedAxios.post.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create user" }));

    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue(""));
    expect(screen.getByLabelText("Email")).toHaveValue("");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Role")).toHaveValue("");
  });

  it("shows the server error message when the API call fails", async () => {
    mockedAxios.isAxiosError.mockReturnValue(true);
    mockedAxios.post.mockRejectedValue({
      response: { data: { error: "Email already in use" } },
    });
    const user = userEvent.setup();
    const { onSuccess } = renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create user" }));

    expect(await screen.findByText("Email already in use")).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("shows a fallback error message when the API call fails without a specific message", async () => {
    mockedAxios.isAxiosError.mockReturnValue(false);
    mockedAxios.post.mockRejectedValue(new Error("Network error"));
    const user = userEvent.setup();
    renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create user" }));

    expect(await screen.findByText("Could not create user")).toBeInTheDocument();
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
    renderForm();

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Create user" }));

    expect(await screen.findByRole("button", { name: "Creating..." })).toBeDisabled();

    resolvePost({ data: {} });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Create user" })).not.toBeDisabled(),
    );
  });
});

describe("UserForm (edit mode)", () => {
  it("pre-fills the name and email from the given user, with an empty password", () => {
    renderEditForm();

    expect(screen.getByLabelText("Name")).toHaveValue("Ada Lovelace");
    expect(screen.getByLabelText("Email")).toHaveValue("ada@example.com");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Role")).toHaveValue(Role.agent);
    expect(screen.getByText("Leave blank to keep the current password.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });

  it("submits an update without a password when the password field is left blank", async () => {
    mockedAxios.put.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    const { onSuccess } = renderEditForm();

    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Ada King");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(mockedAxios.put).toHaveBeenCalledWith("/api/users/user-1", {
        name: "Ada King",
        email: "ada@example.com",
        password: "",
        role: Role.agent,
      }),
    );
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it("submits an update with a new password when one is provided", async () => {
    mockedAxios.put.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    renderEditForm();

    await user.type(screen.getByLabelText("Password"), "newpassword123");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(mockedAxios.put).toHaveBeenCalledWith("/api/users/user-1", {
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: "newpassword123",
        role: Role.agent,
      }),
    );
  });

  it("shows a validation error when the password is provided but too short", async () => {
    const user = userEvent.setup();
    renderEditForm();

    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Password must be at least 8 characters"),
    ).toBeInTheDocument();
    expect(mockedAxios.put).not.toHaveBeenCalled();
  });

  it("shows the server error message when the update fails", async () => {
    mockedAxios.isAxiosError.mockReturnValue(true);
    mockedAxios.put.mockRejectedValue({
      response: { data: { error: "Email already in use" } },
    });
    const user = userEvent.setup();
    const { onSuccess } = renderEditForm();

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Email already in use")).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
