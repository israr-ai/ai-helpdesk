import type { NextFunction, Request, Response } from "express";
import { APIError } from "better-auth";
import { Prisma } from "../generated/prisma/client";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof APIError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    res.status(400).json({ error: "Email already in use" });
    return;
  }

  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Something went wrong" });
}
