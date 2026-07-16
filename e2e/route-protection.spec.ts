import { expect, test } from "@playwright/test";
import { loginAsAdmin, loginAsAgent } from "./fixtures";

test.describe("Route protection and roles", () => {
  test("unauthenticated user visiting / is redirected to /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL("/login");
  });

  test("unauthenticated user visiting /user is redirected to /login", async ({ page }) => {
    await page.goto("/user");
    await expect(page).toHaveURL("/login");
  });

  test("unauthenticated user visiting /tickets is redirected to /login", async ({ page }) => {
    await page.goto("/tickets");
    await expect(page).toHaveURL("/login");
  });

  test("admin can access /user directly", async ({ page }) => {
    await loginAsAdmin(page);

    await page.goto("/user");
    await expect(page).toHaveURL("/user");
    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
  });

  test("agent (non-admin) is redirected away from /user to /", async ({ page }) => {
    await loginAsAgent(page);

    await page.goto("/user");
    await expect(page).toHaveURL("/");
  });

  test("admin can access /tickets directly", async ({ page }) => {
    await loginAsAdmin(page);

    await page.goto("/tickets");
    await expect(page).toHaveURL("/tickets");
    await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  });

  test("agent (non-admin) can access /tickets directly, unlike the admin-only /user page", async ({
    page,
  }) => {
    await loginAsAgent(page);

    await page.goto("/tickets");
    await expect(page).toHaveURL("/tickets");
    await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  });

  test("agent NavBar does not show the Users link", async ({ page }) => {
    await loginAsAgent(page);

    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
  });

  test("admin NavBar shows the Users link", async ({ page }) => {
    await loginAsAdmin(page);

    await expect(page.getByRole("link", { name: "Users" })).toBeVisible();
  });

  test("agent NavBar shows the Tickets link", async ({ page }) => {
    await loginAsAgent(page);

    await expect(page.getByRole("link", { name: "Tickets" })).toBeVisible();
  });

  test("admin NavBar shows the Tickets link", async ({ page }) => {
    await loginAsAdmin(page);

    await expect(page.getByRole("link", { name: "Tickets" })).toBeVisible();
  });

  test("session persists across a page reload", async ({ page }) => {
    await loginAsAdmin(page);
    await expect(page).toHaveURL("/");

    await page.reload();

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Users" })).toBeVisible();
  });

  test("sign out redirects to /login and ends the session", async ({ page }) => {
    await loginAsAdmin(page);
    await expect(page).toHaveURL("/");

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");

    // The session is really gone, not just a client-side navigation: visiting
    // a protected route again bounces back to /login instead of rendering.
    await page.goto("/");
    await expect(page).toHaveURL("/login");
  });
});
