import { Router } from "express";
import { receiveEmailSchema } from "core";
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
    select: { id: true, subject: true, fromEmail: true, status: true, createdAt: true },
  });

  res.status(201).json({ ticket });
});
