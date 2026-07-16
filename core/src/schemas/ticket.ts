import { z } from "zod";

export enum TicketStatus {
  open = "open",
  resolved = "resolved",
  closed = "closed",
}

export enum TicketCategory {
  general_question = "general_question",
  technical_question = "technical_question",
  refund_request = "refund_request",
}

export const receiveEmailSchema = z.object({
  fromEmail: z.email("Please provide a valid email address"),
  fromName: z.string().trim().min(1).optional(),
  subject: z.string().trim().min(1, "Subject is required"),
  body: z.string().trim().min(1, "Body is required"),
});

export type ReceiveEmailInput = z.infer<typeof receiveEmailSchema>;
