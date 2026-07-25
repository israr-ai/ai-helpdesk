import { Router } from "express";
import { emailsQuerySchema } from "core";
import { prisma } from "../db";
import { Prisma } from "../generated/prisma/client";
import { AI_AGENT_EMAIL } from "../lib/aiAgentUser";
import { validateBody } from "../lib/validateBody";
import { requireAuth } from "../middleware/requireAuth";

export const emailsRouter = Router();

interface EmailLogRow {
  id: string;
  ticketId: string;
  subject: string;
  fromEmail: string;
  fromName: string | null;
  direction: "inbound" | "outbound";
  body: string;
  authorName: string | null;
  isAi: boolean;
  createdAt: Date;
}

// There's no dedicated "email" table — this stitches together every inbound
// message that created a ticket (Ticket) and every reply sent since
// (TicketReply) into one chronological log, since together they *are* the
// account's full email history. Built with a raw UNION rather than two
// Prisma queries merged in JS so pagination/ordering/filtering happen once,
// in the DB, over the combined set.
emailsRouter.get("/", requireAuth, async (req, res) => {
  const query = validateBody(emailsQuerySchema, req.query, res);
  if (!query) return;

  const directionFilter = query.direction ? Prisma.sql`WHERE direction = ${query.direction}` : Prisma.empty;

  const [rows, countRows] = await Promise.all([
    prisma.$queryRaw<EmailLogRow[]>(Prisma.sql`
      SELECT * FROM (
        SELECT
          t.id AS id,
          t.id AS "ticketId",
          t.subject AS subject,
          t."fromEmail" AS "fromEmail",
          t."fromName" AS "fromName",
          'inbound' AS direction,
          t.body AS body,
          NULL::text AS "authorName",
          false AS "isAi",
          t."createdAt" AS "createdAt"
        FROM ticket t
        UNION ALL
        SELECT
          tr.id AS id,
          tr."ticketId" AS "ticketId",
          t.subject AS subject,
          t."fromEmail" AS "fromEmail",
          t."fromName" AS "fromName",
          CASE WHEN tr."senderType" = 'agent' THEN 'outbound' ELSE 'inbound' END AS direction,
          tr.body AS body,
          u.name AS "authorName",
          (u.email = ${AI_AGENT_EMAIL}) AS "isAi",
          tr."createdAt" AS "createdAt"
        FROM ticket_reply tr
        JOIN ticket t ON t.id = tr."ticketId"
        JOIN "user" u ON u.id = tr."authorId"
      ) combined
      ${directionFilter}
      ORDER BY "createdAt" DESC
      LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}
    `),
    prisma.$queryRaw<{ count: number }[]>(Prisma.sql`
      SELECT COUNT(*)::int AS count FROM (
        SELECT 'inbound' AS direction FROM ticket
        UNION ALL
        SELECT CASE WHEN tr."senderType" = 'agent' THEN 'outbound' ELSE 'inbound' END AS direction
        FROM ticket_reply tr
      ) combined
      ${directionFilter}
    `),
  ]);

  res.json({ emails: rows, total: countRows[0].count });
});
