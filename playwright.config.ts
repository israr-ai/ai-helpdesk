import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Dedicated ports so e2e runs never collide with (or accidentally reuse) a
// normal `bun run dev` session. See server/.env.test and client/.env.test.
const SERVER_URL = "http://localhost:3101";
const CLIENT_URL = "http://localhost:5174";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [["html", { outputFolder: "./e2e/playwright-report" }]],
  use: {
    baseURL: CLIENT_URL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  globalSetup: path.join(__dirname, "e2e/global-setup.ts"),
  webServer: [
    {
      command: "bun run dev:e2e",
      cwd: path.join(__dirname, "server"),
      url: `${SERVER_URL}/api/health`,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "bun run dev:e2e",
      cwd: path.join(__dirname, "client"),
      url: CLIENT_URL,
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
