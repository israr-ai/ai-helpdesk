// Must be imported first, before any other module, so Sentry can instrument them.
import "./sentry";

import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { toNodeHandler } from "better-auth/node";
import * as Sentry from "@sentry/node";
import { auth } from "./auth";
import { prisma } from "./db";
import { startQueue as startAutoResolveQueue } from "./jobs/autoResolveTicket";
import { startQueue as startClassifyQueue } from "./jobs/classifyTicket";
import { boss } from "./lib/queue";
import { errorHandler } from "./middleware/errorHandler";
import { contactsRouter } from "./routes/contacts";
import { emailsRouter } from "./routes/emails";
import { ticketsRouter } from "./routes/tickets";
import { usersRouter } from "./routes/users";
import { webhooksRouter } from "./routes/webhooks";



const app = express();
const port = process.env.PORT ?? 3001;



app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.use("/api/users", usersRouter);
app.use("/api/webhooks", webhooksRouter);
app.use("/api/tickets", ticketsRouter);
app.use("/api/contacts", contactsRouter);
app.use("/api/emails", emailsRouter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok" });
  } catch (err) {
    console.error("Database health check failed:", err);
    res.status(500).json({ status: "error", message: "Database unavailable" });
  }
});

// Production only: the client's built assets live alongside this server in
// the same deploy (see the root Dockerfile), so this one service serves
// both — no separate static host, no CORS. The SPA fallback re-serves
// index.html for any non-API GET so client-side routes (e.g. /tickets)
// survive a hard refresh; unmatched /api/* requests fall through to
// Express's normal 404 instead of getting index.html.
if (process.env.NODE_ENV === "production") {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.join(__dirname, "../../client/dist");

  app.use(express.static(clientDist));

  app.get("/*splat", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// Must be registered after all routes, but before errorHandler.
Sentry.setupExpressErrorHandler(app);

app.use(errorHandler);

boss.on("error", (err) => {
  console.error("pg-boss error:", err);
  Sentry.captureException(err);
});

await boss.start();
await startClassifyQueue();
await startAutoResolveQueue();

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
