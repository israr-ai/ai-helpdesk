import type { Response } from "express";
import { ticketIdSchema } from "core";

export function parseTicketId(id: string, res: Response): string | undefined {
  const parsed = ticketIdSchema.safeParse(id);

  if (!parsed.success) {
    res.status(400).json({ error: "Invalid ticket ID" });
    return undefined;
  }

  return parsed.data;
}
