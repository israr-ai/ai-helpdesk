import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { ArrowLeftIcon } from "lucide-react";
import { TICKET_STATUSES, TicketCategory, type TicketStatus } from "core";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Link } from "@/components/ui/link";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCategory, type TicketRow } from "@/components/TicketsTable";

interface Assignee {
  id: string;
  name: string;
}

interface TicketDetail extends TicketRow {
  body: string;
  updatedAt: string;
  assignedTo: Assignee | null;
}

const SELECT_CLASSNAME =
  "h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 transition-colors outline-none hover:border-gray-300 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:border-gray-700";

const SIDEBAR_LABEL_CLASSNAME = "text-sm font-medium text-gray-700 dark:text-gray-300";

const STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  resolved: "Resolved",
  closed: "Closed",
};

function formatStatus(status: TicketStatus) {
  return STATUS_LABELS[status];
}

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data, isPending, isError } = useQuery({
    queryKey: ["ticket", id],
    queryFn: async () => {
      const res = await axios.get<{ ticket: TicketDetail }>(`/api/tickets/${id}`);
      return res.data.ticket;
    },
  });

  const { data: assigneesData } = useQuery({
    queryKey: ["ticket-assignees"],
    queryFn: async () => {
      const res = await axios.get<{ assignees: Assignee[] }>("/api/tickets/assignees");
      return res.data.assignees;
    },
  });

  const assignMutation = useMutation({
    mutationFn: async (assignedToId: string | null) => {
      const res = await axios.patch<{ ticket: TicketDetail }>(`/api/tickets/${id}/assignee`, {
        assignedToId,
      });
      return res.data.ticket;
    },
    onSuccess: (ticket) => {
      queryClient.setQueryData(["ticket", id], ticket);
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (status: TicketStatus) => {
      const res = await axios.patch<{ ticket: TicketDetail }>(`/api/tickets/${id}/status`, {
        status,
      });
      return res.data.ticket;
    },
    onSuccess: (ticket) => {
      queryClient.setQueryData(["ticket", id], ticket);
    },
  });

  const categoryMutation = useMutation({
    mutationFn: async (category: TicketCategory | null) => {
      const res = await axios.patch<{ ticket: TicketDetail }>(`/api/tickets/${id}/category`, {
        category,
      });
      return res.data.ticket;
    },
    onSuccess: (ticket) => {
      queryClient.setQueryData(["ticket", id], ticket);
    },
  });

  const assignees = assigneesData ?? [];

  return (
    <div className="min-h-[calc(100svh-4rem)] bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-[1200px] px-6 py-10">
        <Link to="/tickets" variant="nav" className="flex items-center gap-1.5">
          <ArrowLeftIcon className="size-4" />
          Back to tickets
        </Link>

        {isError && (
          <Alert variant="destructive" className="mt-6">
            <AlertDescription>Could not load this ticket.</AlertDescription>
          </Alert>
        )}

        {isPending && !isError && (
          <div className="mt-8">
            <Skeleton className="h-9 w-2/3" />
            <div className="mt-4 flex gap-6">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-40" />
            </div>
            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[3fr_1fr]">
              <Skeleton className="h-48 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          </div>
        )}

        {data && (
          <div className="mt-8">
            <div className="border-b border-gray-200 pb-6 dark:border-gray-800">
              <h1 className="text-[32px] leading-tight font-bold tracking-tight text-gray-900 dark:text-gray-50">
                {data.subject}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-gray-500 dark:text-gray-400">
                <span>
                  From:{" "}
                  <span className="font-medium text-gray-900 dark:text-gray-100">
                    {data.fromEmail}
                  </span>
                </span>
                <span>Created: {new Date(data.createdAt).toLocaleString()}</span>
                <span>Updated: {new Date(data.updatedAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[3fr_1fr]">
              <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                <h2 className="text-sm font-medium text-gray-900 dark:text-gray-100">Message</h2>
                <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                  From {data.fromName ?? data.fromEmail}
                </p>
                <p className="mt-3 text-base whitespace-pre-wrap text-gray-900 dark:text-gray-100">
                  {data.body}
                </p>
              </div>

              <div className="flex flex-col justify-center gap-5 rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
                <div>
                  <span className={SIDEBAR_LABEL_CLASSNAME}>Status</span>
                  <select
                    value={data.status}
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
                  <span className={SIDEBAR_LABEL_CLASSNAME}>Category</span>
                  <select
                    value={data.category ?? ""}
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
                  <span className={SIDEBAR_LABEL_CLASSNAME}>Assigned To</span>
                  <select
                    value={data.assignedTo?.id ?? ""}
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
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
