import { expect, test, type APIRequestContext } from "@playwright/test";
import { API_BASE_URL, EMAIL_WEBHOOK_SECRET, loginAsAgent } from "./fixtures";

// Pure backend endpoint used purely as fixture setup — there's no UI for
// creating a ticket, so specs seed one the same way e2e/webhooks.spec.ts
// exercises the webhook itself.
const WEBHOOK_URL = `${API_BASE_URL}/api/webhooks/email`;

function unique(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function seedTicket(
  request: APIRequestContext,
  overrides: { subject?: string; fromEmail?: string; fromName?: string; body?: string } = {},
) {
  const tag = unique("ticket");
  const payload = {
    fromEmail: overrides.fromEmail ?? `${tag}@example.com`,
    fromName: overrides.fromName ?? "Jane Customer",
    subject: overrides.subject ?? `Where is my order? (${tag})`,
    body: overrides.body ?? `My order still hasn't arrived. Ref: ${tag}`,
  };

  const response = await request.post(WEBHOOK_URL, {
    headers: { "x-webhook-secret": EMAIL_WEBHOOK_SECRET },
    data: payload,
  });

  expect(response.status()).toBe(201);
  const json = await response.json();

  // The webhook's response only selects { id, subject, fromEmail, status,
  // createdAt } (see server/src/routes/webhooks.ts) — body/fromName aren't
  // echoed back, so return what was actually sent for those.
  return {
    id: json.ticket.id as string,
    subject: json.ticket.subject as string,
    fromEmail: json.ticket.fromEmail as string,
    fromName: payload.fromName,
    body: payload.body,
  };
}

test.describe("Ticket detail page (/tickets/:id)", () => {
  test("renders a freshly seeded ticket's real details, and the back link returns to /tickets", async ({
    page,
    request,
  }) => {
    const ticket = await seedTicket(request, { fromName: "Jane Customer" });

    await loginAsAgent(page);
    await page.goto(`/tickets/${ticket.id}`);

    await expect(page.getByRole("heading", { name: ticket.subject })).toBeVisible();
    await expect(page.getByText(`From: ${ticket.fromEmail}`)).toBeVisible();
    await expect(page.getByText(ticket.body)).toBeVisible();
    await expect(page.getByText("No replies yet.")).toBeVisible();

    await page.getByRole("link", { name: "Back to tickets" }).click();
    await expect(page).toHaveURL("/tickets");
    await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  });

  test("changing status, category, and assignee via the selects persists across a reload", async ({
    page,
    request,
  }) => {
    const ticket = await seedTicket(request);

    await loginAsAgent(page);

    // A freshly-webhooked ticket is immediately claimed by the AI auto-resolve
    // pipeline ("new" -> "processing"), which locks the status select in the UI
    // until AI hands off to "open"/"resolved". e2e has no GEMINI_API_KEY
    // configured, so that hand-off only happens eventually via the dead-letter
    // queue's safety net — too slow/racy to wait on here. This test is about
    // the selects persisting a change, not the AI hand-off, so release the
    // AI's claim deterministically through the real status endpoint (the same
    // PATCH the UI itself calls) before asserting on select defaults.
    const releaseResponse = await page.request.patch(
      `${API_BASE_URL}/api/tickets/${ticket.id}/status`,
      { data: { status: "open" } },
    );
    expect(releaseResponse.ok()).toBeTruthy();

    await page.goto(`/tickets/${ticket.id}`);
    await expect(page.getByRole("heading", { name: ticket.subject })).toBeVisible();

    const statusSelect = page.getByRole("combobox").nth(0);
    const categorySelect = page.getByRole("combobox").nth(1);
    const assigneeSelect = page.getByRole("combobox").nth(2);

    // Defaults once the ticket is off the AI-owned "new"/"processing" statuses:
    // open, uncategorized, unassigned.
    await expect(statusSelect).toHaveValue("open");
    await expect(categorySelect).toHaveValue("");
    await expect(assigneeSelect).toHaveValue("");

    // Wait for the real assignee list to load before selecting by label.
    await expect(page.getByRole("option", { name: "E2E Agent" })).toBeAttached();

    await statusSelect.selectOption("resolved");
    await expect(statusSelect).toHaveValue("resolved");

    await categorySelect.selectOption("technical_question");
    await expect(categorySelect).toHaveValue("technical_question");

    const [assigneeId] = await assigneeSelect.selectOption({ label: "E2E Agent" });
    await expect(assigneeSelect).toHaveValue(assigneeId);

    // Reload and re-fetch from the real backend — proves the PATCHes actually
    // persisted to the DB, not just an optimistic client-side cache update.
    await page.reload();

    const reloadedStatusSelect = page.getByRole("combobox").nth(0);
    const reloadedCategorySelect = page.getByRole("combobox").nth(1);
    const reloadedAssigneeSelect = page.getByRole("combobox").nth(2);

    await expect(reloadedStatusSelect).toHaveValue("resolved");
    await expect(reloadedCategorySelect).toHaveValue("technical_question");
    await expect(reloadedAssigneeSelect).toHaveValue(assigneeId);
  });

  test("submitting a reply appends it to the thread and persists across a reload", async ({
    page,
    request,
  }) => {
    const ticket = await seedTicket(request);
    const replyBody = `Thanks for reaching out — reference ${unique("reply")}`;

    await loginAsAgent(page);
    await page.goto(`/tickets/${ticket.id}`);
    await expect(page.getByRole("heading", { name: ticket.subject })).toBeVisible();
    await expect(page.getByText("No replies yet.")).toBeVisible();

    await page.getByLabel("Add a reply").fill(replyBody);
    await page.getByRole("button", { name: "Send reply" }).click();

    // Scope to the reply's own <li> — the agent's name also appears in the
    // NavBar, so an unscoped getByText("E2E Agent") would be ambiguous.
    const replyItem = page.locator("li", { hasText: replyBody });
    await expect(replyItem).toBeVisible();
    await expect(replyItem.getByText("E2E Agent")).toBeVisible();
    await expect(replyItem.getByText("Agent", { exact: true })).toBeVisible();
    await expect(page.getByText("Replies (1)")).toBeVisible();
    await expect(page.getByLabel("Add a reply")).toHaveValue("");

    // Reload to prove the reply round-tripped to the real backend, not just
    // the client-side query cache set in ReplyForm's onSuccess handler.
    await page.reload();

    await expect(page.locator("li", { hasText: replyBody })).toBeVisible();
    await expect(page.getByText("Replies (1)")).toBeVisible();
    await expect(page.getByText("No replies yet.")).toHaveCount(0);
  });
});
