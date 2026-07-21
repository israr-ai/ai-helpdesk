import Parse from "@sendgrid/inbound-mail-parser";
import { Router } from "express";
import formidableMiddleware from "express-formidable";
import { receiveEmailSchema, type ReceiveEmailInput } from "core";
import { prisma } from "../db";
import { enqueueAutoResolveJob } from "../jobs/autoResolveTicket";
import { enqueueClassifyJob } from "../jobs/classifyTicket";
import { validateBody } from "../lib/validateBody";

export const webhooksRouter = Router();

async function createTicketFromEmail(input: ReceiveEmailInput) {
  const ticket = await prisma.ticket.create({
    data: input,
    select: { id: true, subject: true, body: true, fromEmail: true, fromName: true, status: true, createdAt: true },
  });

  // Both enqueues go through pg-boss and return once durably persisted — actual
  // classification/resolution runs out of process in the workers, so neither blocks the response.
  await enqueueClassifyJob(ticket);
  const claimedForAutoResolve = await enqueueAutoResolveJob(ticket);

  // enqueueAutoResolveJob already flipped the DB row to "processing" — reflect that in
  // the response instead of the pre-claim "new" value captured by prisma.ticket.create above.
  if (claimedForAutoResolve) ticket.status = "processing";

  return ticket;
}

webhooksRouter.post("/email", async (req, res) => {
  if (req.header("x-webhook-secret") !== process.env.EMAIL_WEBHOOK_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const data = validateBody(receiveEmailSchema, req.body, res);
  if (!data) return;

  const ticket = await createTicketFromEmail(data);
  res.status(201).json({ ticket });
});

const SENDGRID_PARSE_CONFIG = { keys: ["from", "subject", "text"] };

// SendGrid's `from` field is a raw mail header value — `"Jenny Bourne" <jenny@example.com>`
// or a bare `jenny@example.com` — never pre-split into name/email for us.
function parseFromHeader(raw: string): { fromEmail: string; fromName: string | undefined } {
  const match = raw.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (!match) return { fromEmail: raw.trim(), fromName: undefined };

  const name = match[1].trim();
  return { fromEmail: match[2].trim(), fromName: name.length > 0 ? name : undefined };
}

// SendGrid's Inbound Parse webhook POSTs multipart/form-data and can't send custom
// headers, so — unlike /email above — the shared secret has to travel as a query param
// on the Inbound Parse "Destination URL" instead:
// https://<host>/api/webhooks/sendgrid-inbound?secret=<EMAIL_WEBHOOK_SECRET>
webhooksRouter.post("/sendgrid-inbound", formidableMiddleware(), async (req, res) => {
  if (req.query.secret !== process.env.EMAIL_WEBHOOK_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parser = new Parse(SENDGRID_PARSE_CONFIG, { body: req.fields, files: [] });
  const parsed = parser.keyValues();
  const { fromEmail, fromName } = parseFromHeader(String(parsed.from ?? ""));

  const data = validateBody(
    receiveEmailSchema,
    { fromEmail, fromName, subject: parsed.subject, body: parsed.text },
    res,
  );
  if (!data) return;

  const ticket = await createTicketFromEmail(data);
  res.status(201).json({ ticket });
});
