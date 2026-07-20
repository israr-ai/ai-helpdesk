import { z } from "zod";

export const TICKET_STATUSES = ["new", "processing", "open", "resolved", "closed"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export enum TicketCategory {
  general_question = "general_question",
  technical_question = "technical_question",
  refund_request = "refund_request",
}

export const TICKET_SORT_FIELDS = ["subject", "fromName", "status", "category", "createdAt"] as const;
export type TicketSortField = (typeof TICKET_SORT_FIELDS)[number];

// Prisma's `@default(cuid())` generates CUID v1, so this intentionally uses
// the (deprecated-but-still-supported) v1 validator, not z.cuid2().
export const ticketIdSchema = z.cuid({ error: "Invalid ticket ID" });

// Sentinel for "category is null" — lets the category filter offer an
// "Uncategorized" option alongside the real TicketCategory values.
export const UNCATEGORIZED = "uncategorized" as const;

export const ticketsQuerySchema = z.object({
  sortBy: z.enum(TICKET_SORT_FIELDS).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  status: z.enum(TICKET_STATUSES).optional(),
  category: z.enum([...Object.values(TicketCategory), UNCATEGORIZED]).optional(),
  sender: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type TicketsQuery = z.infer<typeof ticketsQuerySchema>;

export const receiveEmailSchema = z.object({
  fromEmail: z.email("Please provide a valid email address").max(254),
  fromName: z.string().trim().min(1).max(255).optional(),
  subject: z.string().trim().min(1, "Subject is required").max(255),
  body: z.string().trim().min(1, "Body is required").max(1000),
});

export type ReceiveEmailInput = z.infer<typeof receiveEmailSchema>;

export const updateTicketAssigneeSchema = z.object({
  assignedToId: z.string().nullable(),
});

export type UpdateTicketAssigneeInput = z.infer<typeof updateTicketAssigneeSchema>;

export const updateTicketStatusSchema = z.object({
  status: z.enum(TICKET_STATUSES),
});

export type UpdateTicketStatusInput = z.infer<typeof updateTicketStatusSchema>;

export const updateTicketCategorySchema = z.object({
  category: z.enum(TicketCategory).nullable(),
});

export type UpdateTicketCategoryInput = z.infer<typeof updateTicketCategorySchema>;

export enum ReplySenderType {
  agent = "agent",
  customer = "customer",
}

export const createTicketReplySchema = z.object({
  body: z.string().trim().min(1, "Reply cannot be empty"),
});

export type CreateTicketReplyInput = z.infer<typeof createTicketReplySchema>;
