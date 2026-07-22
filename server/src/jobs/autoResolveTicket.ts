import * as Sentry from "@sentry/node";
import { prisma } from "../db";
import { ReplySenderType, type Ticket } from "../generated/prisma/client";
import { getAiAgentUser } from "../lib/aiAgentUser";
import { getKnowledgeBase } from "../lib/knowledgeBase";
import { boss } from "../lib/queue";
import { sendTicketReplyEmail } from "../lib/sendEmail";
import { textToHtml } from "../lib/textToHtml";
import { attemptAutoResolveTicket } from "../routes/tickets";

export const AUTO_RESOLVE_QUEUE = "auto-resolve-ticket";
// Where a job lands once it's exhausted every retry (e.g. a sustained Groq outage) —
// its only job is to make sure the ticket doesn't stay stuck on "processing" forever.
const AUTO_RESOLVE_DEAD_LETTER_QUEUE = "auto-resolve-ticket-dlq";

interface AutoResolveJobData {
  ticketId: string;
  subject: string;
  body: string;
  fromName: string | null;
  fromEmail: string;
}

async function createQueue() {
  await boss.createQueue(AUTO_RESOLVE_DEAD_LETTER_QUEUE);
  await boss.createQueue(AUTO_RESOLVE_QUEUE);

  // createQueue() only applies these options the first time the queue is ever created —
  // on every later startup it's a no-op, so a config change (like adding deadLetter here)
  // would silently never reach a queue that already existed. updateQueue() is idempotent
  // and always re-applies the current config, so it belongs on every startup, not just the first.
  await boss.updateQueue(AUTO_RESOLVE_QUEUE, {
    retryLimit: 3,
    retryBackoff: true,
    deadLetter: AUTO_RESOLVE_DEAD_LETTER_QUEUE,
  });
}

// Called once at server startup: creates the queue (plus its dead-letter queue), then
// registers the worker that attempts a knowledge-base resolution and, if confident,
// replies and resolves the ticket.
export async function startQueue() {
  await createQueue();

  await boss.work<AutoResolveJobData>(AUTO_RESOLVE_QUEUE, async ([job]) => {
    const { ticketId, subject, body, fromName, fromEmail } = job.data;

    try {
      // The new -> processing claim happens once, at enqueue time (see below) — not here.
      // Doing it here would make a pg-boss retry silently no-op on attempt 2/3 (the ticket
      // is already "processing" by then), which looks like a "successful" job that never
      // actually retried the AI call, leaving the ticket stuck.
      const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { status: true } });
      if (!ticket || ticket.status !== "processing") return;

      const customerFirstName = fromName?.trim().split(/\s+/)[0] ?? null;
      const resolution = await attemptAutoResolveTicket(subject, body, getKnowledgeBase(), customerFirstName);

      if (!resolution) {
        // Couldn't confidently resolve it — hand it back to a human instead of leaving it
        // assigned to the AI agent.
        await prisma.ticket.updateMany({
          where: { id: ticketId, status: "processing" },
          data: { status: "open", assignedToId: null },
        });
        return;
      }

      const aiAgent = await getAiAgentUser();

      const resolutionHtml = textToHtml(resolution);

      await prisma.$transaction([
        prisma.ticketReply.create({
          data: {
            ticketId,
            authorId: aiAgent.id,
            senderType: ReplySenderType.agent,
            body: resolution,
            bodyHtml: resolutionHtml,
          },
        }),
        prisma.ticket.updateMany({
          where: { id: ticketId, status: "processing" },
          data: { status: "resolved", resolvedAt: new Date(), resolvedByAi: true },
        }),
      ]);

      try {
        await sendTicketReplyEmail({
          to: fromEmail,
          toName: fromName,
          subject: `Re: ${subject}`,
          text: resolution,
          html: resolutionHtml,
        });
      } catch (err) {
        // Email delivery is best-effort — the ticket is already resolved and the reply
        // is visible in-app, so a mail-provider hiccup shouldn't fail the job/retry it.
        console.error("sendTicketReplyEmail failed (auto-resolve)", err);
        Sentry.captureException(err);
      }
    } catch (err) {
      // pg-boss swallows this to drive its own retry/dead-letter logic, so it never
      // becomes an unhandled rejection Sentry would catch on its own — report it here.
      Sentry.captureException(err);
      throw err;
    }
  });

  // Safety net: a permanently failed job (retries exhausted) must not leave the ticket
  // stuck on "processing" with nobody, human or AI, ever looking at it again.
  await boss.work<AutoResolveJobData>(AUTO_RESOLVE_DEAD_LETTER_QUEUE, async ([job]) => {
    const { ticketId } = job.data;
    await prisma.ticket.updateMany({
      where: { id: ticketId, status: "processing" },
      data: { status: "open", assignedToId: null },
    });
  });
}

// Claims the ticket (new -> processing) and enqueues the job, returning once both are
// durably persisted — the Groq call itself happens later, out of process, so this
// never blocks the caller on model latency. Returns whether the claim actually landed,
// so the caller can reflect the ticket's real, now-current status rather than a stale
// pre-claim value (it was "new" a moment ago; it's "processing" now).
export async function enqueueAutoResolveJob(
  ticket: Pick<Ticket, "id" | "subject" | "body" | "fromName" | "fromEmail">,
): Promise<boolean> {
  const aiAgent = await getAiAgentUser();

  const claimed = await prisma.ticket.updateMany({
    where: { id: ticket.id, status: "new" },
    data: { status: "processing", assignedToId: aiAgent.id },
  });

  const data: AutoResolveJobData = {
    ticketId: ticket.id,
    subject: ticket.subject,
    body: ticket.body,
    fromName: ticket.fromName,
    fromEmail: ticket.fromEmail,
  };
  await boss.send(AUTO_RESOLVE_QUEUE, data);

  return claimed.count > 0;
}
