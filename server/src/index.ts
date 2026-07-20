import express from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth";
import { prisma } from "./db";
import { startQueue as startAutoResolveQueue } from "./jobs/autoResolveTicket";
import { startQueue as startClassifyQueue } from "./jobs/classifyTicket";
import { boss } from "./lib/queue";
import { errorHandler } from "./middleware/errorHandler";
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

app.use(errorHandler);

boss.on("error", (err) => console.error("pg-boss error:", err));

await boss.start();
await startClassifyQueue();
await startAutoResolveQueue();

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
