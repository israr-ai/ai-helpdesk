import { Router } from "express";
import { fromNodeHeaders } from "better-auth/node";
import {
  createTicketReplySchema,
  ticketsQuerySchema,
  updateTicketAssigneeSchema,
  updateTicketCategorySchema,
  updateTicketStatusSchema,
  UNCATEGORIZED,
} from "core";
import { auth } from "../auth";
import { prisma } from "../db";
import { Prisma, ReplySenderType } from "../generated/prisma/client";
import { polishReply } from "../lib/ai";
import { parseTicketId } from "../lib/parseTicketId";
import { requireTicketExists } from "../lib/requireTicketExists";
import { textToHtml } from "../lib/textToHtml";
import { validateBody } from "../lib/validateBody";
import { requireAuth } from "../middleware/requireAuth";

export const ticketsRouter = Router();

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

  if (!(await requireTicketExists(id, res))) return;

  const ticket = await prisma.ticket.update({
    where: { id },
    data: { status: data.status },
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
    orderBy: { createdAt: "asc" },
  });

  res.json({ replies });
});

ticketsRouter.post<{ id: string }>("/:id/replies", requireAuth, async (req, res) => {
  const data = validateBody(createTicketReplySchema, req.body, res);
  if (!data) return;

  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  if (!(await requireTicketExists(id, res))) return;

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

  res.status(201).json({ reply });
});

ticketsRouter.post<{ id: string }>("/:id/replies/polish", requireAuth, async (req, res) => {
  const data = validateBody(createTicketReplySchema, req.body, res);
  if (!data) return;

  const id = parseTicketId(req.params.id, res);
  if (!id) return;

  if (!(await requireTicketExists(id, res))) return;

  const body = await polishReply(data.body);

  res.json({ body });
});
