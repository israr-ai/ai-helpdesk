import type { TicketCategory, TicketStatus } from "core";

export interface Assignee {
  id: string;
  name: string;
}

export interface Ticket {
  id: string;
  subject: string;
  fromEmail: string;
  fromName: string | null;
  body: string;
  status: TicketStatus;
  category: TicketCategory | null;
  createdAt: string;
  updatedAt: string;
  assignedTo: Assignee | null;
}
