import axios from "axios";
import { useMutation } from "@tanstack/react-query";
import { SparklesIcon } from "lucide-react";
import { SanitizedHtml } from "@/components/SanitizedHtml";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ErrorMessage";
import type { Ticket } from "@/types/ticket";

interface TicketSummaryProps {
  ticket: Ticket;
}

export function TicketSummary({ ticket }: TicketSummaryProps) {
  const summaryMutation = useMutation({
    mutationFn: async () => {
      const res = await axios.post<{ summary: string }>(`/api/tickets/${ticket.id}/summary`);
      return res.data.summary;
    },
  });

  return (
    <div>
      <div className="border-b border-gray-200 pb-6 dark:border-gray-800">
        <h1 className="text-[32px] leading-tight font-bold tracking-tight text-gray-900 dark:text-gray-50">
          {ticket.subject}
        </h1>

        <div className="mt-3 flex flex-col gap-1 text-sm text-gray-500 dark:text-gray-400">
          <span>
            From:{" "}
            <span className="font-medium text-gray-900 dark:text-gray-100">
              {ticket.fromEmail}
            </span>
          </span>
          <span>Created: {new Date(ticket.createdAt).toLocaleString()}</span>
          <span>Updated: {new Date(ticket.updatedAt).toLocaleString()}</span>
        </div>
      </div>

      <h2 className="mt-6 text-sm font-medium text-gray-900 dark:text-gray-100">Message</h2>
      <div className="mt-3 rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          From {ticket.fromName ?? ticket.fromEmail}
        </p>
        <SanitizedHtml
          html={ticket.body}
          className="mt-3 text-base whitespace-pre-wrap text-gray-900 dark:text-gray-100"
        />
      </div>

      <div className="mt-3">
        <Button
          type="button"
          variant="outline"
          disabled={summaryMutation.isPending}
          onClick={() => summaryMutation.mutate()}
        >
          <SparklesIcon data-icon="inline-start" />
          {summaryMutation.isPending ? "Summarizing..." : "Summarize"}
        </Button>

        {summaryMutation.isError && (
          <ErrorMessage className="mt-2">
            Couldn't summarize this ticket. Please try again.
          </ErrorMessage>
        )}

        {summaryMutation.data && (
          <div className="mt-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">Summary</h3>
            <p className="mt-1.5 text-sm whitespace-pre-wrap text-gray-700 dark:text-gray-300">
              {summaryMutation.data}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
