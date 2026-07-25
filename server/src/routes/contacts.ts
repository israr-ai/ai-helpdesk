import { Router } from "express";
import { contactsQuerySchema } from "core";
import { prisma } from "../db";
import type { Prisma } from "../generated/prisma/client";
import { validateBody } from "../lib/validateBody";
import { requireAuth } from "../middleware/requireAuth";

export const contactsRouter = Router();

// There's no separate Contact table — a "contact" is just the set of distinct
// senders across tickets, derived from Ticket.fromEmail/fromName rather than
// stored anywhere. `distinct` + `orderBy: createdAt desc` gives one row per
// contact (their most recent ticket) in a single indexed query; counts per
// contact come from a second, lightweight groupBy.
contactsRouter.get("/", requireAuth, async (req, res) => {
  const query = validateBody(contactsQuerySchema, req.query, res);
  if (!query) return;

  const where: Prisma.TicketWhereInput = query.search
    ? {
        OR: [
          { fromName: { contains: query.search, mode: "insensitive" } },
          { fromEmail: { contains: query.search, mode: "insensitive" } },
        ],
      }
    : {};

  const [latestPerContact, counts] = await Promise.all([
    prisma.ticket.findMany({
      where,
      distinct: ["fromEmail"],
      orderBy: { createdAt: "desc" },
      select: { fromEmail: true, fromName: true, createdAt: true, status: true },
    }),
    prisma.ticket.groupBy({ by: ["fromEmail"], where, _count: { _all: true } }),
  ]);

  const countByEmail = new Map(counts.map((c) => [c.fromEmail, c._count._all]));

  const total = latestPerContact.length;
  const start = (query.page - 1) * query.pageSize;

  const contacts = latestPerContact.slice(start, start + query.pageSize).map((t) => ({
    email: t.fromEmail,
    name: t.fromName,
    ticketCount: countByEmail.get(t.fromEmail) ?? 0,
    lastContactAt: t.createdAt,
    lastStatus: t.status,
  }));

  res.json({ contacts, total });
});
