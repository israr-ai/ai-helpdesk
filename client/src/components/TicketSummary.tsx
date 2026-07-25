import axios from "axios";
import { useMutation } from "@tanstack/react-query";
import { SparklesIcon } from "lucide-react";
import { AiTag } from "@/components/AiTag";
import { SanitizedHtml } from "@/components/SanitizedHtml";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ErrorMessage";
import { AI_PANEL_CLASSNAME } from "@/lib/styles";
import { formatTicketRef } from "@/lib/ticketMeta";
import { cn } from "@/lib/utils";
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
      <div className="border-b border-border pb-6">
        <div className="flex items-baseline gap-3">
          <h1 className="font-heading text-[32px] leading-tight font-semibold tracking-tight text-foreground">
            {ticket.subject}
          </h1>
          <span className="font-mono text-sm text-muted-foreground">{formatTicketRef(ticket.id)}</span>
        </div>

        <div className="mt-3 flex flex-col gap-1 font-mono text-xs text-muted-foreground">
          <span>
            FROM <span className="text-foreground">{ticket.fromEmail}</span>
          </span>
          <span>CREATED {new Date(ticket.createdAt).toLocaleString()}</span>
          <span>UPDATED {new Date(ticket.updatedAt).toLocaleString()}</span>
        </div>
      </div>

      <h2 className="mt-6 text-sm font-medium text-foreground">Message</h2>
      <div className="mt-3 rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-muted-foreground">From {ticket.fromName ?? ticket.fromEmail}</p>
        <SanitizedHtml
          html={ticket.body}
          className="mt-3 text-base whitespace-pre-wrap text-foreground [&_a]:text-signal-ai [&_a]:underline [&_a]:underline-offset-2"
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
          <div className={cn(AI_PANEL_CLASSNAME, "mt-3")}>
            <AiTag>Summary</AiTag>
            <p className="mt-1.5 text-sm whitespace-pre-wrap text-foreground">
              {summaryMutation.data}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
