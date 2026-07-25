import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TICKET_STATUSES, TicketCategory, type TicketStatus } from "core";
import { AiTag } from "@/components/AiTag";
import { formatCategory } from "@/components/TicketsTable";
import { AI_PANEL_CLASSNAME, FORM_LABEL_CLASSNAME } from "@/lib/styles";
import { cn } from "@/lib/utils";
import type { Assignee, Ticket } from "@/types/ticket";

interface UpdateTicketProps {
  ticket: Ticket;
  className?: string;
}

const SELECT_CLASSNAME =
  "h-9 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-3 text-sm text-foreground transition-colors outline-none hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const STATUS_LABELS: Record<TicketStatus, string> = {
  new: "New",
  processing: "Processing",
  open: "Open",
  resolved: "Resolved",
  closed: "Closed",
};

// "new" and "processing" are owned by the auto-resolve pipeline — an agent can't
// manually put a ticket into either state, only wait for it to land on "open" or
// "resolved" (or step in once it does).
const MANUALLY_SETTABLE_STATUSES = TICKET_STATUSES.filter(
  (status) => status !== "new" && status !== "processing",
);

function formatStatus(status: TicketStatus) {
  return STATUS_LABELS[status];
}

export function UpdateTicket({ ticket, className }: UpdateTicketProps) {
  const queryClient = useQueryClient();

  const { data: assigneesData } = useQuery({
    queryKey: ["ticket-assignees"],
    queryFn: async () => {
      const res = await axios.get<{ assignees: Assignee[] }>("/api/tickets/assignees");
      return res.data.assignees;
    },
  });

  const assignMutation = useMutation({
    mutationFn: async (assignedToId: string | null) => {
      const res = await axios.patch<{ ticket: UpdateTicketProps["ticket"] }>(
        `/api/tickets/${ticket.id}/assignee`,
        { assignedToId },
      );
      return res.data.ticket;
    },
    onSuccess: (updatedTicket) => {
      queryClient.setQueryData(["ticket", ticket.id], updatedTicket);
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (status: TicketStatus) => {
      const res = await axios.patch<{ ticket: UpdateTicketProps["ticket"] }>(
        `/api/tickets/${ticket.id}/status`,
        { status },
      );
      return res.data.ticket;
    },
    onSuccess: (updatedTicket) => {
      queryClient.setQueryData(["ticket", ticket.id], updatedTicket);
    },
  });

  const categoryMutation = useMutation({
    mutationFn: async (category: TicketCategory | null) => {
      const res = await axios.patch<{ ticket: UpdateTicketProps["ticket"] }>(
        `/api/tickets/${ticket.id}/category`,
        { category },
      );
      return res.data.ticket;
    },
    onSuccess: (updatedTicket) => {
      queryClient.setQueryData(["ticket", ticket.id], updatedTicket);
    },
  });

  const assignees = assigneesData ?? [];

  // While the auto-resolve pipeline owns the ticket ("new"/"processing"), the dropdown
  // is locked and shows every status so the current value still renders correctly.
  const isAiOwned = ticket.status === "new" || ticket.status === "processing";
  const statusOptions = isAiOwned ? TICKET_STATUSES : MANUALLY_SETTABLE_STATUSES;

  return (
    <div className={cn("flex flex-col gap-3 rounded-xl border border-border bg-card p-4", className)}>
      <div className="flex items-center gap-3">
        <span className={cn(FORM_LABEL_CLASSNAME, "w-24 shrink-0")}>Status</span>
        <select
          value={ticket.status}
          onChange={(e) => statusMutation.mutate(e.target.value as TicketStatus)}
          disabled={statusMutation.isPending || isAiOwned}
          className={SELECT_CLASSNAME}
        >
          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {formatStatus(status)}
            </option>
          ))}
        </select>
      </div>
      {isAiOwned && (
        <div className={`${AI_PANEL_CLASSNAME} p-2.5`}>
          <AiTag className="text-[9px]">Reviewing</AiTag>
          <p className="mt-1 text-xs text-muted-foreground">
            Status will update automatically once the AI finishes.
          </p>
        </div>
      )}

      <div className="flex items-center gap-3">
        <span className={cn(FORM_LABEL_CLASSNAME, "w-24 shrink-0")}>Category</span>
        <select
          value={ticket.category ?? ""}
          onChange={(e) =>
            categoryMutation.mutate((e.target.value || null) as TicketCategory | null)
          }
          disabled={categoryMutation.isPending}
          className={SELECT_CLASSNAME}
        >
          <option value="">Uncategorized</option>
          {Object.values(TicketCategory).map((category) => (
            <option key={category} value={category}>
              {formatCategory(category)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-3">
        <span className={cn(FORM_LABEL_CLASSNAME, "w-24 shrink-0")}>Assigned To</span>
        <select
          value={ticket.assignedTo?.id ?? ""}
          onChange={(e) => assignMutation.mutate(e.target.value || null)}
          disabled={assignMutation.isPending}
          className={SELECT_CLASSNAME}
        >
          <option value="">Unassigned</option>
          {assignees.map((assignee) => (
            <option key={assignee.id} value={assignee.id}>
              {assignee.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
