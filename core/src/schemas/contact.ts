import { z } from "zod";

export const contactsQuerySchema = z.object({
  search: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type ContactsQuery = z.infer<typeof contactsQuerySchema>;
