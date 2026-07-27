import { TicketCategory, type TicketStatus } from "core";

// Short, stable reference derived from the real id — same idea as Linear/Stripe
// refs. Not a fabricated sequence: same id always yields the same ref.
export function formatTicketRef(id: string): string {
  return `TK-${id.slice(-6).toUpperCase()}`;
}

interface StatusMeta {
  label: string;
  dotClassName: string;
  textClassName: string;
  /** Compact pill treatment: tinted background + matching text. */
  pillClassName: string;
  /** Signal actively changing — gets the radar-blip pulse. */
  live: boolean;
}

export const STATUS_META: Record<TicketStatus, StatusMeta> = {
  new: {
    label: "New",
    dotClassName: "bg-signal-urgent",
    textClassName: "text-signal-urgent",
    pillClassName: "bg-signal-urgent/10 text-signal-urgent",
    live: true,
  },
  processing: {
    label: "Processing",
    dotClassName: "bg-signal-ai",
    textClassName: "text-signal-ai",
    pillClassName: "bg-signal-ai/10 text-signal-ai",
    live: true,
  },
  open: {
    label: "Open",
    dotClassName: "bg-foreground",
    textClassName: "text-foreground",
    pillClassName: "bg-foreground/10 text-foreground",
    live: false,
  },
  resolved: {
    label: "Resolved",
    dotClassName: "bg-signal-resolved",
    textClassName: "text-signal-resolved",
    pillClassName: "bg-signal-resolved/10 text-signal-resolved",
    live: false,
  },
  closed: {
    label: "Closed",
    dotClassName: "bg-signal-idle",
    textClassName: "text-muted-foreground",
    pillClassName: "bg-muted text-muted-foreground",
    live: false,
  },
};

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
  [TicketCategory.general_question]: "General Question",
  [TicketCategory.technical_question]: "Technical Question",
  [TicketCategory.refund_request]: "Refund Request",
};

export function formatCategory(category: TicketCategory) {
  return CATEGORY_LABELS[category];
}
