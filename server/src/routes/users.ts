import { Router } from "express";
import { prisma } from "../db";
import { requireRole } from "../middleware/requireRole";

export const usersRouter = Router();

usersRouter.get("/", requireRole(["admin"]), async (_req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  res.json({ users });
});
