import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { TicketCategory, type TicketStatus } from "core";
import { AlertCircleIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export interface TicketRow {
  id: string;
  subject: string;
  fromEmail: string;
  fromName: string | null;
  status: TicketStatus;
  category: TicketCategory | null;
  createdAt: string;
}

const STATUS_VARIANTS: Record<TicketStatus, "default" | "secondary" | "outline"> = {
  open: "default",
  resolved: "secondary",
  closed: "outline",
};

function formatCategory(category: TicketCategory) {
  return category
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function TicketsTable() {
  const {
    data: tickets,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["tickets"],
    queryFn: async () => {
      const res = await axios.get<{ tickets: TicketRow[] }>("/api/tickets");
      return res.data.tickets;
    },
  });

  if (isError) {
    return (
      <Alert variant="destructive" className="mt-6">
        <AlertCircleIcon />
        <AlertDescription>Could not load tickets.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
        <thead className="bg-gray-100 dark:bg-gray-900">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Subject
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Sender
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Status
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Category
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Created
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-800 dark:bg-gray-900">
          {isPending &&
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-40" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-32" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-16" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-24" />
                </td>
                <td className="px-4 py-3">
                  <Skeleton className="h-4 w-24" />
                </td>
              </tr>
            ))}

          {tickets?.map((ticket) => (
            <tr key={ticket.id}>
              <td className="px-4 py-3 text-sm text-gray-900 dark:text-gray-100">
                {ticket.subject}
              </td>
              <td className="px-4 py-3 text-sm">
                <div className="text-gray-900 dark:text-gray-100">{ticket.fromName ?? "—"}</div>
                <div className="text-gray-500 dark:text-gray-400">{ticket.fromEmail}</div>
              </td>
              <td className="px-4 py-3 text-sm">
                <Badge variant={STATUS_VARIANTS[ticket.status]} className="capitalize">
                  {ticket.status}
                </Badge>
              </td>
              <td className="px-4 py-3 text-sm">
                {ticket.category ? (
                  <Badge variant="secondary">{formatCategory(ticket.category)}</Badge>
                ) : (
                  <span className="text-gray-500 dark:text-gray-400">—</span>
                )}
              </td>
              <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                {new Date(ticket.createdAt).toLocaleDateString()}
              </td>
            </tr>
          ))}

          {tickets?.length === 0 && (
            <tr>
              <td
                colSpan={5}
                className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400"
              >
                No tickets found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
