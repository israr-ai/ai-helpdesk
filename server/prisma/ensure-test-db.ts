// Creates the e2e test database if it doesn't exist yet. `prisma migrate deploy`
// requires the database to already exist, unlike `migrate dev`.
import { Client } from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL must be set (expected .env.test to be loaded via NODE_ENV=test)");
}

const url = new URL(databaseUrl);
const dbName = url.pathname.replace(/^\//, "");

// Guard against accidentally running this against a non-test database.
if (!dbName.includes("test")) {
  throw new Error(
    `Refusing to run against database "${dbName}" — expected a test database (name should contain "test").`,
  );
}

// Connect to the default maintenance database to run CREATE DATABASE.
const adminUrl = new URL(databaseUrl);
adminUrl.pathname = "/postgres";

const client = new Client({ connectionString: adminUrl.toString() });

await client.connect();
try {
  const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (rowCount === 0) {
    await client.query(`CREATE DATABASE "${dbName}"`);
    console.log(`Created database "${dbName}".`);
  } else {
    console.log(`Database "${dbName}" already exists, skipping.`);
  }
} finally {
  await client.end();
}
