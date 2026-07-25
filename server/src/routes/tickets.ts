import { createGroq } from "@ai-sdk/groq";
import { generateText } from "ai";
import { Router } from "express";
import { fromNodeHeaders } from "better-auth/node";
import {
  createTicketReplySchema,
  TICKET_STATUSES,
  ticketsQuerySchema,
  updateTicketAssigneeSchema,
  updateTicketCategorySchema,
  updateTicketStatusSchema,
  UNCATEGORIZED,
} from "core";
import { auth } from "../auth";
import { prisma } from "../db";
import { Prisma, ReplySenderType, TicketCategory } from "../generated/prisma/client";
import { parseTicketId } from "../lib/parseTicketId";
import { requireTicketExists } from "../lib/requireTicketExists";
import { sendTicketReplyEmail } from "../lib/sendEmail";
import { textToHtml } from "../lib/textToHtml";
import { validateBody } from "../lib/validateBody";
import { requireAuth } from "../middleware/requireAuth";

export const ticketsRouter = Router();

export async function polishReply(
  body: string,
  agentName: string,
  customerName: string | null,
): Promise<string> {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY environment variable is required");
  }

  const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

  const { text } = await generateText({
    model: groq("openai/gpt-oss-20b"),
    system:
      "You polish customer support reply drafts written by support agents. " +
      "Improve grammar, clarity, and tone while keeping the meaning, facts, and intent unchanged. " +
      "Keep it concise. Reply with only the polished text, no preamble or quotes. " +
      (customerName
        ? `Open the reply by addressing the customer by name: ${customerName}.`
        : "Open the reply with a friendly greeting."),
    prompt: body,
  });

  return `${text.trim()}\n\n— ${agentName}\nhttp://israrx.in`;
}

interface SummarizableReply {
  body: string;
  senderType: ReplySenderType;
  author: { name: string };
}

interface SummarizableTicket {
  subject: string;
  body: string;
  fromName: string | null;
  fromEmail: string;
}

function buildTicketTranscript(ticket: SummarizableTicket, replies: SummarizableReply[]): string {
  const lines = [
    `Subject: ${ticket.subject}`,
    `Customer (${ticket.fromName ?? ticket.fromEmail}): ${ticket.body}`,
  ];

  for (const reply of replies) {
    const label =
      reply.senderType === ReplySenderType.agent
        ? `Agent (${reply.author.name})`
        : `Customer (${reply.author.name})`;
    lines.push(`${label}: ${reply.body}`);
  }

  return lines.join("\n\n");
}

export async function summarizeTicket(
  ticket: SummarizableTicket,
  replies: SummarizableReply[],
): Promise<string> {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY environment variable is required");
  }

  const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

  const { text } = await generateText({
    model: groq("openai/gpt-oss-20b"),
    system:
      "You summarize customer support tickets for a busy support agent. " +
      "Read the original message and the full reply history, then write a short summary " +
      "(2-4 sentences) covering what the customer wants, what's been done so far, and any " +
      "open question or next step. Reply with only the summary text, no preamble or quotes.",
    prompt: buildTicketTranscript(ticket, replies),
  });

  return text.trim();
}

const CLASSIFIABLE_CATEGORIES = Object.values(TicketCategory);

export async function classifyTicket(subject: string, body: string): Promise<TicketCategory | null> {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY environment variable is required");
  }

  const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

  const { text } = await generateText({
    model: groq("openai/gpt-oss-20b"),
    system:
      "You classify customer support tickets into exactly one category. " +
      `Reply with only one of these exact words: ${CLASSIFIABLE_CATEGORIES.join(", ")}, or "unclear" if none of ` +
      "them clearly fit. No preamble, no punctuation, no quotes — just the single word.",
    prompt: `Subject: ${subject}\n\n${body}`,
  });

  const category = text.trim().toLowerCase();
  return (CLASSIFIABLE_CATEGORIES as string[]).includes(category) ? (category as TicketCategory) : null;
}

const UNRESOLVED_SENTINEL = "UNRESOLVED";

// Returns a ready-to-send resolution reply, or null if the ticket should go to a human
// agent instead — either because the knowledge base doesn't clearly cover it, or because
// it matches one of the knowledge base's own escalation rules (legal threats, refund
// requests outside the policy window, chargebacks, account security, low confidence).
export async function attemptAutoResolveTicket(
  subject: string,
  body: string,
  knowledgeBase: string,
  customerName: string | null,
): Promise<string | null> {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY environment variable is required");
  }

  const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

  let text: string;
  try {
    ({ text } = await generateText({
      model: groq("openai/gpt-oss-20b"),
      system:
        "You are a customer support assistant that auto-resolves incoming support tickets using ONLY the " +
        "knowledge base below. Never invent policy, steps, or facts that aren't in it.\n\n" +
        `${knowledgeBase}\n\n` +
        "If the knowledge base clearly and fully answers the customer's message, reply with only the finished, " +
        "customer-facing resolution message, ready to send as-is: no preamble or quotes. Use a professional, " +
        "customer-friendly tone and format it properly for an email — short paragraphs or a numbered/bulleted " +
        "list where that aids clarity. " +
        (customerName
          ? `Open by addressing the customer by name: ${customerName}. `
          : "Open with a friendly greeting. ") +
        'Close on its own line with the sign-off "Code with Mosh Support" (no agent name). ' +
        "Otherwise — including any case covered by the knowledge base's own Escalation Rules section, or if " +
        `you're not confident — reply with exactly the single word ${UNRESOLVED_SENTINEL} and nothing else.`,
      prompt: `Subject: ${subject}\n\n${body}`,
    }));
  } catch (err) {
    // Treated the same as "can't confidently resolve" — the caller opens the ticket for a
    // human agent instead of relying on pg-boss's retry/dead-letter path for this failure.
    console.error("attemptAutoResolveTicket: generateText failed", err);
    return null;
  }

  const trimmed = text.trim();
  return trimmed === UNRESOLVED_SENTINEL ? null : trimmed;
}

const TICKET_DETAIL_SELECT = {
  id: true,
  subject: true,
  body: true,
  fromEmail: true,
  fromName: true,
  status: true,
  category: true,
  createdAt: true,
  updatedAt: true,
  assignedTo: { select: { id: true, name: true } },
} satisfies Prisma.TicketSelect;

const TICKET_REPLY_SELECT = {
  id: true,
  body: true,
  bodyHtml: true,
  senderType: true,
  createdAt: true,
  author: { select: { id: true, name: true } },
} satisfies Prisma.TicketReplySelect;

ticketsRouter.get("/assignees", requireAuth, async (_req, res) => {
  const assignees = await prisma.user.findMany({
    where: { deletedAt: null },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  res.json({ assignees });
});

ticketsRouter.get("/", requireAuth, async (req, res) => {
  const query = validateBody(ticketsQuerySchema, req.query, res);
  if (!query) return;

  const where: Prisma.TicketWhereInput = {
    status: query.status,
    category: query.category === UNCATEGORIZED ? null : query.category,
    ...(query.sender && {
      OR: [
        { fromName: { contains: query.sender, mode: "insensitive" } },
        { fromEmail: { contains: query.sender, mode: "insensitive" } },
      ],
    }),
  };

  const [tickets, total] = await Promise.all([
    prisma.ticket.findMany({
      select: {
        id: true,
        subject: true,
        fromEmail: true,
        fromName: true,
        status: true,
        category: true,
        createdAt: true,
      },
      where,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.TicketOrderByWithRelationInput,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.ticket.count({ where }),
  ]);

  res.json({ tickets, total });
});

type TicketStatsRow = {
  total_tickets: number;
  open_tickets: number;
  resolved_by_ai_count: number;
  resolved_by_ai_percentage: number;
  average_resolution_time_ms: number | null;
};

ticketsRouter.get("/stats", requireAuth, async (_req, res) => {
  // Aggregation lives in the get_ticket_stats() DB function (see the
  // add_ticket_stats_functions migration) rather than here, so it stays in one
  // place no matter what ends up querying it.
  const [stats] = await prisma.$queryRaw<TicketStatsRow[]>`SELECT * FROM get_ticket_stats()`;

  res.json({
    totalTickets: stats.total_tickets,
    openTickets: stats.open_tickets,
    resolvedByAiCount: stats.resolved_by_ai_count,
    resolvedByAiPercentage: stats.resolved_by_ai_percentage,
    averageResolutionTimeMs: stats.average_resolution_time_ms,
  });
});

ticketsRouter.get("/stats/daily", requireAuth, async (_req, res) => {
  // See get_daily_ticket_counts() (add_ticket_stats_functions migration) — it fills in
  // every day of the trailing 30-day window so a day with zero tickets still gets a
  // zero row instead of a gap in the x-axis.
  const rows = await prisma.$queryRaw<{ day: Date; count: number }[]>`SELECT * FROM get_daily_ticket_counts()`;

  res.json({
    days: rows.map((row) => ({ date: row.day.toISOString().slice(0, 10), count: Number(row.count) })),
  });
});

ticketsRouter.get("/stats/breakdown", requireAuth, async (_req, res) => {
  const [statusRows, categoryRows] = await Promise.all([
    prisma.ticket.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.ticket.groupBy({ by: ["category"], _count: { _all: true } }),
  ]);

  // Zero-fill every status/category — including ones no ticket currently has —
  // so the chart's slices/legend are stable instead of appearing/disappearing.
  const statusCounts = new Map(statusRows.map((r) => [r.status, r._count._all]));
  const byStatus = TICKET_STATUSES.map((status) => ({ status, count: statusCounts.get(status) ?? 0 }));

  const categoryCounts = new Map(categoryRows.map((r) => [r.category, r._count._all]));
  const byCategory = [
    ...Object.values(TicketCategory).map((category) => ({ category, count: categoryCounts.get(category) ?? 0 })),
    { category: UNCATEGORIZED, count: categoryCounts.get(null) ?? 0 },
  ];

  res.json({ byStatus, byCategory });
});

ticketsRouter.get<{ id: string }>("/:id", requireAuth, async (req, res) => {
  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  const ticket = await prisma.ticket.findUnique({
    select: TICKET_DETAIL_SELECT,
    where: { id },
  });

  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  res.json({ ticket });
});

ticketsRouter.patch<{ id: string }>("/:id/assignee", requireAuth, async (req, res) => {
  const data = validateBody(updateTicketAssigneeSchema, req.body, res);
  if (!data) return;

  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  if (!(await requireTicketExists(id, res))) return;

  if (data.assignedToId) {
    const assignee = await prisma.user.findUnique({
      where: { id: data.assignedToId },
      select: { deletedAt: true },
    });
    if (!assignee || assignee.deletedAt) {
      res.status(400).json({ error: "Assignee not found" });
      return;
    }
  }

  const ticket = await prisma.ticket.update({
    where: { id },
    data: { assignedToId: data.assignedToId },
    select: TICKET_DETAIL_SELECT,
  });

  res.json({ ticket });
});

ticketsRouter.patch<{ id: string }>("/:id/status", requireAuth, async (req, res) => {
  const data = validateBody(updateTicketStatusSchema, req.body, res);
  if (!data) return;

  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  const existing = await prisma.ticket.findUnique({ where: { id }, select: { resolvedAt: true } });
  if (!existing) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const isResolved = data.status === "resolved" || data.status === "closed";

  const ticket = await prisma.ticket.update({
    where: { id },
    data: {
      status: data.status,
      // A manual status change is a human decision, not the AI auto-resolve job, so it
      // always clears AI attribution. resolvedAt is preserved across resolved -> closed
      // (so "average resolution time" isn't inflated by however long a ticket sat resolved
      // before being closed) but stamped fresh the first time it reaches either state, and
      // cleared entirely if the ticket is reopened.
      resolvedByAi: false,
      resolvedAt: isResolved ? (existing.resolvedAt ?? new Date()) : null,
    },
    select: TICKET_DETAIL_SELECT,
  });

  res.json({ ticket });
});

ticketsRouter.patch<{ id: string }>("/:id/category", requireAuth, async (req, res) => {
  const data = validateBody(updateTicketCategorySchema, req.body, res);
  if (!data) return;

  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  if (!(await requireTicketExists(id, res))) return;

  const ticket = await prisma.ticket.update({
    where: { id },
    data: { category: data.category },
    select: TICKET_DETAIL_SELECT,
  });

  res.json({ ticket });
});

ticketsRouter.get<{ id: string }>("/:id/replies", requireAuth, async (req, res) => {
  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  const replies = await prisma.ticketReply.findMany({
    where: { ticketId: id },
    select: TICKET_REPLY_SELECT,
    orderBy: { createdAt: "desc" },
  });

  res.json({ replies });
});

ticketsRouter.post<{ id: string }>("/:id/replies", requireAuth, async (req, res) => {
  const data = validateBody(createTicketReplySchema, req.body, res);
  if (!data) return;

  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    select: { subject: true, fromEmail: true, fromName: true },
  });
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const reply = await prisma.ticketReply.create({
    data: {
      ticketId: id,
      authorId: session.user.id,
      senderType: ReplySenderType.agent,
      body: data.body,
      bodyHtml: textToHtml(data.body),
    },
    select: TICKET_REPLY_SELECT,
  });

  try {
    await sendTicketReplyEmail({
      to: ticket.fromEmail,
      toName: ticket.fromName,
      subject: `Re: ${ticket.subject}`,
      text: data.body,
      html: reply.bodyHtml,
    });
  } catch (err) {
    // Email delivery is best-effort — the reply is already saved and visible in-app,
    // so a mail-provider hiccup shouldn't fail a request that otherwise succeeded.
    console.error("sendTicketReplyEmail failed", err);
  }

  res.status(201).json({ reply });
});

ticketsRouter.post<{ id: string }>("/:id/replies/polish", requireAuth, async (req, res) => {
  const data = validateBody(createTicketReplySchema, req.body, res);
  if (!data) return;

  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  const ticket = await prisma.ticket.findUnique({ where: { id }, select: { fromName: true } });
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const customerFirstName = ticket.fromName?.trim().split(/\s+/)[0] ?? null;
  const body = await polishReply(data.body, session.user.name, customerFirstName);

  res.json({ body });
});

ticketsRouter.post<{ id: string }>("/:id/summary", requireAuth, async (req, res) => {
  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    select: { subject: true, body: true, fromName: true, fromEmail: true },
  });
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const replies = await prisma.ticketReply.findMany({
    where: { ticketId: id },
    select: { body: true, senderType: true, author: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });

  const summary = await summarizeTicket(ticket, replies);

  res.json({ summary });
});
