import { expect, test } from "@playwright/test";
import { ADMIN_CREDENTIALS, fillLoginForm, loginAsAdmin } from "./fixtures";

test.describe("Login page", () => {
  test("valid admin credentials redirect to / and show an authenticated NavBar", async ({
    page,
  }) => {
    await fillLoginForm(page, ADMIN_CREDENTIALS);

    await page.waitForURL("/");
    await expect(page).toHaveURL("/");

    // NavBar only renders once a session exists.
    await expect(page.getByText("Admin", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Users" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Welcome back, Admin" }),
    ).toBeVisible();
  });

  test("wrong password shows the server-side error alert and stays on /login", async ({
    page,
  }) => {
    await fillLoginForm(page, {
      email: ADMIN_CREDENTIALS.email,
      password: "definitely-the-wrong-password",
    });

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL("/login");
    // NavBar must not render — no session was established.
    await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
  });

  test("unknown email shows the server-side error alert and stays on /login", async ({
    page,
  }) => {
    await fillLoginForm(page, {
      email: `no-such-user-${Date.now()}@example.com`,
      password: "whatever-password",
    });

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL("/login");
  });

  test("empty email and empty password show inline validation errors and do not submit", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(
      page.getByText("Please enter a valid email address"),
    ).toBeVisible();
    await expect(page.getByText("Password is required")).toBeVisible();

    // Still on /login — no request was ever sent.
    await expect(page).toHaveURL("/login");
  });

  test("malformed email shows the email format validation error", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password").fill("some-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(
      page.getByText("Please enter a valid email address"),
    ).toBeVisible();
    await expect(page).toHaveURL("/login");
  });

  test("visiting /login while already authenticated does not force a redirect", async ({
    page,
  }) => {
    // Document current behavior rather than an assumption: LoginPage has no
    // session check of its own, so navigating back to /login while
    // authenticated simply re-renders the login form (NavBar still renders
    // above it, since NavBar lives outside <Routes> in App.tsx).
    await loginAsAdmin(page);
    await expect(page).toHaveURL("/");

    await page.goto("/login");
    await expect(page).toHaveURL("/login");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  });
});
