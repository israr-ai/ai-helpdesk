import { Router } from "express";
import { receiveEmailSchema } from "core";
import { prisma } from "../db";
import { enqueueAutoResolveJob } from "../jobs/autoResolveTicket";
import { enqueueClassifyJob } from "../jobs/classifyTicket";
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
    select: { id: true, subject: true, body: true, fromEmail: true, fromName: true, status: true, createdAt: true },
  });

  // Both enqueues go through pg-boss and return once durably persisted — actual
  // classification/resolution runs out of process in the workers, so neither blocks the response.
  await enqueueClassifyJob(ticket);
  const claimedForAutoResolve = await enqueueAutoResolveJob(ticket);

  // enqueueAutoResolveJob already flipped the DB row to "processing" — reflect that in
  // the response instead of the pre-claim "new" value captured by prisma.ticket.create above.
  if (claimedForAutoResolve) ticket.status = "processing";

  res.status(201).json({ ticket });
});
