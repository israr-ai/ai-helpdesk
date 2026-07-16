import { expect, test } from "@playwright/test";
import { ADMIN_CREDENTIALS, loginAsAdmin } from "./fixtures";

test.describe("Admin user management (/user)", () => {
  test("full CRUD flow: create, list, edit, and delete an agent user", async ({ page }) => {
    const unique = Date.now();
    const createdEmail = `crud-${unique}@example.com`;
    const createdName = `CRUD Test User ${unique}`;

    const updatedEmail = `crud-updated-${unique}@example.com`;
    const updatedName = `CRUD Updated User ${unique}`;

    await loginAsAdmin(page);
    await page.goto("/user");
    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();

    await test.step("Read: seeded admin is listed with correct details", async () => {
      const adminRow = page.locator("tr", { hasText: ADMIN_CREDENTIALS.email });
      await expect(adminRow).toBeVisible();
      // The role badge is display-capitalized via CSS only (className="capitalize"),
      // so the underlying text content is the raw lowercase role value.
      await expect(adminRow.getByText("admin", { exact: true })).toBeVisible();
    });

    await test.step("Create: a new agent user via the Create user dialog", async () => {
      await page.getByRole("button", { name: "Create user" }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();

      await dialog.getByLabel("Name").fill(createdName);
      await dialog.getByLabel("Email").fill(createdEmail);
      await dialog.getByLabel("Password").fill("password123");
      await dialog.getByLabel("Role").selectOption("agent");

      await dialog.getByRole("button", { name: "Create user" }).click();

      await expect(dialog).not.toBeVisible();

      const newRow = page.locator("tr", { hasText: createdEmail });
      await expect(newRow).toBeVisible();
      await expect(newRow.getByText(createdName)).toBeVisible();
      await expect(newRow.getByText("agent", { exact: true })).toBeVisible();

      const today = new Date().toLocaleDateString();
      await expect(newRow).toContainText(today);
    });

    await test.step("Update: edit the newly created user's name, email, and role", async () => {
      const row = page.locator("tr", { hasText: createdEmail });
      await row.getByRole("button", { name: `Edit ${createdName}` }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();

      // Pre-filled with the current values.
      await expect(dialog.getByLabel("Name")).toHaveValue(createdName);
      await expect(dialog.getByLabel("Email")).toHaveValue(createdEmail);
      await expect(dialog.getByLabel("Password")).toHaveValue("");
      await expect(dialog.getByLabel("Role")).toHaveValue("agent");

      await dialog.getByLabel("Name").fill(updatedName);
      await dialog.getByLabel("Email").fill(updatedEmail);
      await dialog.getByLabel("Role").selectOption("admin");

      await dialog.getByRole("button", { name: "Save changes" }).click();

      await expect(dialog).not.toBeVisible();

      await expect(page.locator("tr", { hasText: createdEmail })).toHaveCount(0);

      const updatedRow = page.locator("tr", { hasText: updatedEmail });
      await expect(updatedRow).toBeVisible();
      await expect(updatedRow.getByText(updatedName)).toBeVisible();
      await expect(updatedRow.getByText("admin", { exact: true })).toBeVisible();
    });

    await test.step("Update back to agent so the row can be deleted (admins can't be deleted)", async () => {
      const row = page.locator("tr", { hasText: updatedEmail });
      await row.getByRole("button", { name: `Edit ${updatedName}` }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByLabel("Role").selectOption("agent");
      await dialog.getByRole("button", { name: "Save changes" }).click();
      await expect(dialog).not.toBeVisible();

      const row2 = page.locator("tr", { hasText: updatedEmail });
      await expect(row2.getByText("agent", { exact: true })).toBeVisible();
    });

    await test.step("Delete: remove the agent user via the confirmation dialog", async () => {
      const row = page.locator("tr", { hasText: updatedEmail });
      await row.getByRole("button", { name: `Delete ${updatedName}` }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByText(`Are you sure you want to delete ${updatedName}?`),
      ).toBeVisible();

      await dialog.getByRole("button", { name: "Delete user" }).click();

      await expect(dialog).not.toBeVisible();
      await expect(page.locator("tr", { hasText: updatedEmail })).toHaveCount(0);
    });
  });

  test("admin accounts cannot be deleted", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/user");

    const adminRow = page.locator("tr", { hasText: ADMIN_CREDENTIALS.email });
    await expect(adminRow).toBeVisible();
    await expect(adminRow.getByRole("button", { name: /^Delete /i })).toBeDisabled();
  });
});
