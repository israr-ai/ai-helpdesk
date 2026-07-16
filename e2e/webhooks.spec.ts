import { expect, test } from "@playwright/test";
import { API_BASE_URL, EMAIL_WEBHOOK_SECRET } from "./fixtures";

// Pure backend API endpoint (no UI) — hit the server directly rather than
// going through baseURL, which points at the client on port 5174.
const WEBHOOK_URL = `${API_BASE_URL}/api/webhooks/email`;

function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
}

test.describe("POST /api/webhooks/email", () => {
  test("valid secret + valid body creates an open ticket", async ({ request }) => {
    const fromEmail = uniqueEmail("customer");
    const subject = `Help with my order ${Date.now()}`;

    const response = await request.post(WEBHOOK_URL, {
      headers: { "x-webhook-secret": EMAIL_WEBHOOK_SECRET },
      data: {
        fromEmail,
        fromName: "Jane Customer",
        subject,
        body: "My order hasn't arrived yet, can you help?",
      },
    });

    expect(response.status()).toBe(201);
    const json = await response.json();

    expect(json.ticket).toMatchObject({
      subject,
      fromEmail,
      status: "open",
    });
    expect(json.ticket.id).toBeTruthy();
    expect(json.ticket.createdAt).toBeTruthy();
  });

  test("missing x-webhook-secret header is rejected with 401", async ({ request }) => {
    const response = await request.post(WEBHOOK_URL, {
      data: {
        fromEmail: uniqueEmail("customer"),
        subject: "No auth header",
        body: "This request has no secret header at all.",
      },
    });

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  test("wrong x-webhook-secret value is rejected with 401", async ({ request }) => {
    const response = await request.post(WEBHOOK_URL, {
      headers: { "x-webhook-secret": "definitely-not-the-secret" },
      data: {
        fromEmail: uniqueEmail("customer"),
        subject: "Wrong secret",
        body: "This request has the wrong secret header.",
      },
    });

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  test("valid secret but missing subject is rejected with 400", async ({ request }) => {
    const response = await request.post(WEBHOOK_URL, {
      headers: { "x-webhook-secret": EMAIL_WEBHOOK_SECRET },
      data: {
        fromEmail: uniqueEmail("customer"),
        body: "Body without a subject.",
      },
    });

    expect(response.status()).toBe(400);
    const json = await response.json();
    expect(typeof json.error).toBe("string");
    expect(json.error.length).toBeGreaterThan(0);
  });

  test("valid secret but invalid fromEmail is rejected with 400", async ({ request }) => {
    const response = await request.post(WEBHOOK_URL, {
      headers: { "x-webhook-secret": EMAIL_WEBHOOK_SECRET },
      data: {
        fromEmail: "not-an-email",
        subject: "Invalid email address",
        body: "This request has a malformed fromEmail.",
      },
    });

    expect(response.status()).toBe(400);
    const json = await response.json();
    expect(typeof json.error).toBe("string");
    expect(json.error.length).toBeGreaterThan(0);
  });

  test("fromName is optional — request without it still succeeds", async ({ request }) => {
    const fromEmail = uniqueEmail("customer");
    const subject = `No fromName ${Date.now()}`;

    const response = await request.post(WEBHOOK_URL, {
      headers: { "x-webhook-secret": EMAIL_WEBHOOK_SECRET },
      data: {
        fromEmail,
        subject,
        body: "This request omits fromName entirely.",
      },
    });

    expect(response.status()).toBe(201);
    const json = await response.json();
    expect(json.ticket).toMatchObject({
      subject,
      fromEmail,
      status: "open",
    });
  });
});
