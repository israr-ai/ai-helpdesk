import { Router } from "express";
import {
  ticketsQuerySchema,
  updateTicketAssigneeSchema,
  updateTicketCategorySchema,
  updateTicketStatusSchema,
  UNCATEGORIZED,
} from "core";
import { prisma } from "../db";
import { Prisma } from "../generated/prisma/client";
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
  const { id } = req.params;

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

  const { id } = req.params;

  const existing = await prisma.ticket.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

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

  const { id } = req.params;

  const existing = await prisma.ticket.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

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

  const { id } = req.params;

  const existing = await prisma.ticket.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const ticket = await prisma.ticket.update({
    where: { id },
    data: { category: data.category },
    select: TICKET_DETAIL_SELECT,
  });

  res.json({ ticket });
});
