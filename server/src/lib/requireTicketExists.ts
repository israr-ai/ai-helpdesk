import type { Response } from "express";
import { prisma } from "../db";

export async function requireTicketExists(id: string, res: Response): Promise<boolean> {
  const existing = await prisma.ticket.findUnique({ where: { id }, select: { id: true } });

  if (!existing) {
    res.status(404).json({ error: "Ticket not found" });
    return false;
  }

  return true;
}
