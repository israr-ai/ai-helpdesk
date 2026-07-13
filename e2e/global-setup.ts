import { execSync } from "node:child_process";
import path from "node:path";

const serverDir = path.resolve(__dirname, "..", "server");

// Ensures the e2e database exists, is migrated, and seeded before any test
// runs. Runs after the webServer(s) are already up (Playwright starts those
// first), so the server is live but idle while this prepares its database.
export default async function globalSetup() {
  execSync("bun run db:test:setup", { cwd: serverDir, stdio: "inherit" });
}
