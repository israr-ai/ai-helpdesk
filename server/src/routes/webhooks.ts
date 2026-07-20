import { Router } from "express";
import { receiveEmailSchema } from "core";
import { enqueueClassifyJob } from "../jobs/classifyTicket";
import { prisma } from "../db";
import { validateBody } from "../lib/validateBody";

export const webhooksRouter = Router();

webhooksRouter.post("/email", async (req, res) => {
  if (req.header("x-webhook-secret") !== process.env.EMAIL_WEBHOOK_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const data = validateBody(receiveEmailSchema, req.body, res);
  if (!data) return;

  const { fromEmail, fromName, subject, body } = data;

  const ticket = await prisma.ticket.create({
    data: { fromEmail, fromName, subject, body },
    select: { id: true, subject: true, body: true, fromEmail: true, status: true, createdAt: true },
  });

  // Enqueues via pg-boss and returns once the job is durably persisted — actual
  // classification runs out of process in the worker, so this doesn't block the response.
  await enqueueClassifyJob(ticket);

  res.status(201).json({ ticket });
});
