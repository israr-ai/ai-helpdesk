import { Router } from "express";
import { createUserSchema, updateUserSchema } from "core";
import { z } from "zod";
import { auth } from "../auth";
import { prisma } from "../db";
import { Role } from "../generated/prisma/client";
import { requireRole } from "../middleware/requireRole";

export const usersRouter = Router();

usersRouter.get("/", requireRole(["admin"]), async (_req, res) => {
  const users = await prisma.user.findMany({
    where: { deletedAt: null },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  res.json({ users });
});

usersRouter.post("/", requireRole(["admin"]), async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: z.prettifyError(parsed.error) });
    return;
  }

  const { name, email, password, role } = parsed.data;

  const { user: createdUser } = await auth.api.signUpEmail({
    body: { name, email, password },
  });

  const user = await prisma.user.update({
    where: { id: createdUser.id },
    data: { role },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });

  res.status(201).json({ user });
});

usersRouter.put<{ id: string }>("/:id", requireRole(["admin"]), async (req, res) => {
  const parsed = updateUserSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: z.prettifyError(parsed.error) });
    return;
  }

  const { id } = req.params;
  const { name, email, password, role } = parsed.data;

  if (password) {
    const ctx = await auth.$context;
    const hashedPassword = await ctx.password.hash(password);
    const accounts = await ctx.internalAdapter.findAccounts(id);
    const credentialAccount = accounts.find((account) => account.providerId === "credential");

    
    if (credentialAccount) {
      await ctx.internalAdapter.updatePassword(id, hashedPassword);
    } else {
      await ctx.internalAdapter.createAccount({
        userId: id,
        providerId: "credential",
        password: hashedPassword,
        accountId: id,
      });
    }
  }

  const user = await prisma.user.update({
    where: { id },
    data: { name, email, role },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });

  res.json({ user });
});

usersRouter.delete<{ id: string }>("/:id", requireRole(["admin"]), async (req, res) => {
  const { id } = req.params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: { role: true, deletedAt: true },
  });

  if (!user || user.deletedAt) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (user.role === Role.admin) {
    res.status(400).json({ error: "Admin accounts cannot be deleted" });
    return;
  }

  await prisma.user.update({ where: { id }, data: { deletedAt: new Date() } });

  const ctx = await auth.$context;
  await ctx.internalAdapter.deleteUserSessions(id);

  res.status(204).send();
});
