import { readFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";

// Parses server/.env.test the same way Bun auto-loads it for the server
// process, so specs always use the real seeded/fixture credentials instead
// of a hardcoded guess. See server/.env.test.example for the documented
// shape of this file.
function readServerTestEnv(): Record<string, string> {
  const envPath = path.resolve(__dirname, "..", "server", ".env.test");
  const raw = readFileSync(envPath, "utf-8");
  const env: Record<string, string> = {};

  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;

    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }

  return env;
}

const serverTestEnv = readServerTestEnv();

function required(key: string): string {
  const value = serverTestEnv[key];
  if (!value) {
    throw new Error(`Expected ${key} to be set in server/.env.test`);
  }
  return value;
}

export const ADMIN_CREDENTIALS = {
  email: required("SEED_ADMIN_EMAIL"),
  password: required("SEED_ADMIN_PASSWORD"),
};

// e2e-only fixture user (role=agent), created by e2e/global-setup.ts — see
// there for why it can't live in server/prisma/seed.ts.
export const AGENT_CREDENTIALS = {
  email: required("E2E_AGENT_EMAIL"),
  password: required("E2E_AGENT_PASSWORD"),
};

// Shared secret required by POST /api/webhooks/email (x-webhook-secret
// header). Read from server/.env.test rather than hardcoded so specs stay in
// sync with whatever the server process actually has configured.
export const EMAIL_WEBHOOK_SECRET = required("EMAIL_WEBHOOK_SECRET");

// Server's own base URL. Sourced from BETTER_AUTH_URL because that's the
// actual server base URL variable in server/.env.test, rather than
// hardcoding it separately in specs that need to hit the server directly.
export const API_BASE_URL = required("BETTER_AUTH_URL");

export async function fillLoginForm(
  page: Page,
  credentials: { email: string; password: string },
) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Password").fill(credentials.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function login(
  page: Page,
  credentials: { email: string; password: string },
) {
  await fillLoginForm(page, credentials);
  await page.waitForURL("/");
}

export async function loginAsAdmin(page: Page) {
  await login(page, ADMIN_CREDENTIALS);
}

export async function loginAsAgent(page: Page) {
  await login(page, AGENT_CREDENTIALS);
}
