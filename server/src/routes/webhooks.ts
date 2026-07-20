import { Router } from "express";
import { receiveEmailSchema } from "core";
import { prisma } from "../db";
import type { Ticket } from "../generated/prisma/client";
import { validateBody } from "../lib/validateBody";
import { classifyTicket } from "./tickets";

export const webhooksRouter = Router();

// Fire-and-forget: classification runs after the response is sent, so the sender's request
// never waits on the Gemini call. A failure here (missing key, model error) just gets logged —
// the ticket still exists and can be categorized manually.
function classifyTicketInBackground(ticket: Pick<Ticket, "id" | "subject" | "body">) {
  classifyTicket(ticket.subject, ticket.body)
    .then((category) => {
      if (!category) return;
      return prisma.ticket.updateMany({ where: { id: ticket.id, category: null }, data: { category } });
    })
    .catch((err) => {
      console.error(`Failed to auto-classify ticket ${ticket.id}:`, err);
    });
}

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

  res.status(201).json({ ticket });

  classifyTicketInBackground(ticket);
});
