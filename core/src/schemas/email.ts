import { z } from "zod";

export const EMAIL_DIRECTIONS = ["inbound", "outbound"] as const;
export type EmailDirection = (typeof EMAIL_DIRECTIONS)[number];

export const emailsQuerySchema = z.object({
  direction: z.enum(EMAIL_DIRECTIONS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type EmailsQuery = z.infer<typeof emailsQuerySchema>;
