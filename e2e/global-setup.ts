import { execSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const serverDir = path.resolve(__dirname, "..", "server");

// Ensures the e2e database exists, is migrated, and seeded before any test
// runs. Runs after the webServer(s) are already up (Playwright starts those
// first), so the server is live but idle while this prepares its database.
export default async function globalSetup() {
  execSync("bun run db:test:setup", { cwd: serverDir, stdio: "inherit" });
  createAgentFixtureUser();
}

// `server/prisma/seed.ts` only seeds the single admin user used by both dev
// and e2e — it's the production seed script and shouldn't grow e2e-only
// concerns. Several specs need a non-admin ("agent") session to exercise
// role-gated routes/UI, so this creates one as an e2e-only fixture.
//
// The fixture logic is authored here in e2e/, but it must actually run with
// server/ as its module resolution root: better-auth and the generated
// Prisma client live only in server/node_modules (this is a Bun workspace,
// not a hoisted one), and Bun/Node resolve bare specifiers relative to the
// file being executed, not the process cwd. So this writes a small script
// into server/prisma/ transiently, runs it against the test DB, and deletes
// it again — nothing e2e-specific is left behind in server/.
function createAgentFixtureUser() {
  const scriptContent = `
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { Role } from "../src/generated/prisma/client";
import { prisma } from "../src/db";

const email = process.env.E2E_AGENT_EMAIL;
const password = process.env.E2E_AGENT_PASSWORD;

if (!email || !password) {
  throw new Error("E2E_AGENT_EMAIL and E2E_AGENT_PASSWORD must be set (see server/.env.test)");
}

const existing = await prisma.user.findUnique({ where: { email } });
if (!existing) {
  const userId = randomUUID();
  const passwordHash = await hashPassword(password);
  await prisma.user.create({
    data: {
      id: userId,
      name: "E2E Agent",
      email,
      emailVerified: true,
      role: Role.agent,
      accounts: {
        create: {
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          password: passwordHash,
        },
      },
    },
  });
  console.log(\`[e2e] created agent fixture user: \${email}\`);
} else {
  console.log(\`[e2e] agent fixture user already exists: \${email}\`);
}

await prisma.$disconnect();
`;

  const tmpFile = path.join(serverDir, "prisma", `.e2e-agent-fixture.${process.pid}.ts`);
  writeFileSync(tmpFile, scriptContent, "utf-8");
  try {
    execSync(`bun run "${tmpFile}"`, {
      cwd: serverDir,
      stdio: "inherit",
      env: { ...process.env, NODE_ENV: "test" },
    });
  } finally {
    rmSync(tmpFile, { force: true });
  }
}
