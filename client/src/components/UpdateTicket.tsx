import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TICKET_STATUSES, TicketCategory, type TicketStatus } from "core";
import { formatCategory } from "@/components/TicketsTable";
import { FORM_LABEL_CLASSNAME } from "@/lib/styles";
import type { Assignee, Ticket } from "@/types/ticket";

interface UpdateTicketProps {
  ticket: Ticket;
}

const SELECT_CLASSNAME =
  "h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 transition-colors outline-none hover:border-gray-300 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:border-gray-700";

const STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  resolved: "Resolved",
  closed: "Closed",
};

function formatStatus(status: TicketStatus) {
  return STATUS_LABELS[status];
}

export function UpdateTicket({ ticket }: UpdateTicketProps) {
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

  return (
    <div className="flex flex-col gap-5">
      <div>
        <span className={FORM_LABEL_CLASSNAME}>Status</span>
        <select
          value={ticket.status}
          onChange={(e) => statusMutation.mutate(e.target.value as TicketStatus)}
          disabled={statusMutation.isPending}
          className={`${SELECT_CLASSNAME} mt-1.5`}
        >
          {TICKET_STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatStatus(status)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className={FORM_LABEL_CLASSNAME}>Category</span>
        <select
          value={ticket.category ?? ""}
          onChange={(e) =>
            categoryMutation.mutate((e.target.value || null) as TicketCategory | null)
          }
          disabled={categoryMutation.isPending}
          className={`${SELECT_CLASSNAME} mt-1.5`}
        >
          <option value="">Uncategorized</option>
          {Object.values(TicketCategory).map((category) => (
            <option key={category} value={category}>
              {formatCategory(category)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <span className={FORM_LABEL_CLASSNAME}>Assigned To</span>
        <select
          value={ticket.assignedTo?.id ?? ""}
          onChange={(e) => assignMutation.mutate(e.target.value || null)}
          disabled={assignMutation.isPending}
          className={`${SELECT_CLASSNAME} mt-1.5`}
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
