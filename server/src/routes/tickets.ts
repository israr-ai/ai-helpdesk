import { Router } from "express";
import { ticketsQuerySchema, UNCATEGORIZED } from "core";
import { prisma } from "../db";
import { Prisma } from "../generated/prisma/client";
import { validateBody } from "../lib/validateBody";
import { requireAuth } from "../middleware/requireAuth";

export const ticketsRouter = Router();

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
