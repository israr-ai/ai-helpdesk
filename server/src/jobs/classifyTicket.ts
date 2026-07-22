import * as Sentry from "@sentry/node";
import { prisma } from "../db";
import type { Ticket } from "../generated/prisma/client";
import { boss } from "../lib/queue";
import { classifyTicket } from "../routes/tickets";

export const CLASSIFY_QUEUE = "classify-ticket";

interface ClassifyJobData {
  ticketId: string;
  subject: string;
  body: string;
}

// Retries a few times with exponential backoff — the failure mode here is almost
// always a transient Groq error, not a bad payload.
async function createQueue() {
  await boss.createQueue(CLASSIFY_QUEUE, { retryLimit: 3, retryBackoff: true });
}

// Called once at server startup: creates the queue, then registers the worker
// that runs the AI classification and writes the result back to the ticket.
export async function startQueue() {
  await createQueue();

  await boss.work<ClassifyJobData>(CLASSIFY_QUEUE, async ([job]) => {
    const { ticketId, subject, body } = job.data;

    try {
      const category = await classifyTicket(subject, body);
      if (!category) return;

      await prisma.ticket.updateMany({ where: { id: ticketId, category: null }, data: { category } });
    } catch (err) {
      // pg-boss swallows this to drive its own retry logic, so it never becomes an
      // unhandled rejection Sentry would catch on its own — report it here.
      Sentry.captureException(err);
      throw err;
    }
  });
}

// Enqueues the job and returns once it's durably persisted — the Groq call itself
// happens later, out of process, so this never blocks the caller on model latency.
export async function enqueueClassifyJob(ticket: Pick<Ticket, "id" | "subject" | "body">) {
  const data: ClassifyJobData = { ticketId: ticket.id, subject: ticket.subject, body: ticket.body };
  await boss.send(CLASSIFY_QUEUE, data);
}
