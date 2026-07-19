import { expect, test } from "@playwright/test";
import { ADMIN_CREDENTIALS, API_BASE_URL, EMAIL_WEBHOOK_SECRET, loginAsAdmin } from "./fixtures";

// Pure backend endpoint used purely as fixture setup — there's no UI for
// creating a ticket, so seed one the same way e2e/ticket-detail.spec.ts does.
const WEBHOOK_URL = `${API_BASE_URL}/api/webhooks/email`;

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

  test("deleting an assigned agent unassigns their tickets", async ({ page, request }) => {
    const unique = Date.now();
    const agentEmail = `unassign-${unique}@example.com`;
    const agentName = `Unassign Test User ${unique}`;

    // Seed a ticket directly through the webhook endpoint — there's no UI for
    // creating one, matching the pattern in e2e/ticket-detail.spec.ts.
    const webhookResponse = await request.post(WEBHOOK_URL, {
      headers: { "x-webhook-secret": EMAIL_WEBHOOK_SECRET },
      data: {
        fromEmail: `customer-${unique}@example.com`,
        fromName: "Jane Customer",
        subject: `Needs an agent ${unique}`,
        body: "Please assign this ticket to someone.",
      },
    });
    expect(webhookResponse.status()).toBe(201);
    const { ticket } = await webhookResponse.json();

    await loginAsAdmin(page);

    await test.step("Create the agent who will be assigned the ticket", async () => {
      await page.goto("/user");
      await page.getByRole("button", { name: "Create user" }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();

      await dialog.getByLabel("Name").fill(agentName);
      await dialog.getByLabel("Email").fill(agentEmail);
      await dialog.getByLabel("Password").fill("password123");
      await dialog.getByLabel("Role").selectOption("agent");

      await dialog.getByRole("button", { name: "Create user" }).click();
      await expect(dialog).not.toBeVisible();

      await expect(page.locator("tr", { hasText: agentEmail })).toBeVisible();
    });

    let assignedId = "";

    await test.step("Assign the ticket to the new agent via the ticket detail page", async () => {
      await page.goto(`/tickets/${ticket.id}`);
      await expect(page.getByRole("heading", { name: ticket.subject })).toBeVisible();

      const assigneeSelect = page.getByRole("combobox").nth(2);
      await expect(assigneeSelect).toHaveValue("");

      // Wait for the real assignee list (including the just-created agent)
      // to load before selecting by label.
      await expect(page.getByRole("option", { name: agentName })).toBeAttached();

      const [selectedId] = await assigneeSelect.selectOption({ label: agentName });
      assignedId = selectedId;
      await expect(assigneeSelect).toHaveValue(assignedId);
      expect(assignedId).toBeTruthy();
    });

    await test.step("Delete the agent from the Users page", async () => {
      await page.goto("/user");

      const row = page.locator("tr", { hasText: agentEmail });
      await row.getByRole("button", { name: `Delete ${agentName}` }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByText(`Are you sure you want to delete ${agentName}?`),
      ).toBeVisible();

      await dialog.getByRole("button", { name: "Delete user" }).click();

      await expect(dialog).not.toBeVisible();
      await expect(page.locator("tr", { hasText: agentEmail })).toHaveCount(0);
    });

    await test.step("The ticket is now unassigned, proving the delete cascaded through the real DB", async () => {
      await page.goto(`/tickets/${ticket.id}`);
      await expect(page.getByRole("heading", { name: ticket.subject })).toBeVisible();

      const assigneeSelect = page.getByRole("combobox").nth(2);
      await expect(assigneeSelect).toHaveValue("");

      // The deleted agent is also gone from the assignee dropdown entirely.
      await expect(page.getByRole("option", { name: agentName })).toHaveCount(0);
    });
  });
});
