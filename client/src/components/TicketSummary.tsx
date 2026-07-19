import { SanitizedHtml } from "@/components/SanitizedHtml";
import type { Ticket } from "@/types/ticket";

interface TicketSummaryProps {
  ticket: Ticket;
}

export function TicketSummary({ ticket }: TicketSummaryProps) {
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
    </div>
  );
}
