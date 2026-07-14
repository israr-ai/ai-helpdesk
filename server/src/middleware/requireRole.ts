import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../auth";
import type { Role } from "../generated/prisma/client";

export function requireRole(roles: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });

    if (!session) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!roles.includes(session.user.role as Role)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    next();
  };
}
