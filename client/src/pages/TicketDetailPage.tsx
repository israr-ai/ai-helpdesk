import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { ArrowLeftIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/components/ui/link";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCategory, STATUS_VARIANTS, type TicketRow } from "@/components/TicketsTable";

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
  "h-8 rounded-lg border border-input bg-white px-2 text-sm text-gray-700 transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-gray-900 dark:text-gray-200";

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

  const assignees = assigneesData ?? [];

  return (
    <div className="min-h-[calc(100svh-4rem)] bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-3xl px-6 py-10">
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
          <Card className="mt-6">
            <CardHeader>
              <Skeleton className="h-6 w-2/3" />
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-24 w-full" />
            </CardContent>
          </Card>
        )}

        {data && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-xl">{data.subject}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Badge variant={STATUS_VARIANTS[data.status]} className="capitalize">
                  {data.status}
                </Badge>
                {data.category ? (
                  <Badge variant="secondary">{formatCategory(data.category)}</Badge>
                ) : (
                  <span className="text-sm text-gray-500 dark:text-gray-400">Uncategorized</span>
                )}
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">
                  From: <span className="text-gray-900 dark:text-gray-100">{data.fromEmail}</span>
                </span>

                <div className="flex items-center gap-2">
                  <span className="text-gray-500 dark:text-gray-400">Assigned to:</span>
                  <select
                    value={data.assignedTo?.id ?? ""}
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

              <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                <span>Created: {new Date(data.createdAt).toLocaleString()}</span>
                <span>Updated: {new Date(data.updatedAt).toLocaleString()}</span>
              </div>

              <div className="mt-3 rounded-lg border border-gray-200 p-4 dark:border-gray-800">
                <h2 className="text-sm font-medium text-gray-900 dark:text-gray-100">Message</h2>
                <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                  From {data.fromName ?? data.fromEmail}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-gray-900 dark:text-gray-100">
                  {data.body}
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
