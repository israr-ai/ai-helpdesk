import type { Response } from "express";
import { z } from "zod";

export function validateBody<T>(schema: z.ZodType<T>, body: unknown, res: Response): T | undefined {
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    res.status(400).json({ error: z.prettifyError(parsed.error) });
    return undefined;
  }

  return parsed.data;
}
