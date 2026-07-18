import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { BackLink } from "@/components/BackLink";
import { ErrorMessage } from "@/components/ErrorMessage";
import { ReplyForm } from "@/components/ReplyForm";
import { ReplyThread } from "@/components/ReplyThread";
import { TicketDetailSkeleton } from "@/components/TicketDetailSkeleton";
import { TicketSummary } from "@/components/TicketSummary";
import { UpdateTicket } from "@/components/UpdateTicket";
import type { Ticket } from "@/types/ticket";

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data, isPending, isError } = useQuery({
    queryKey: ["ticket", id],
    queryFn: async () => {
      const res = await axios.get<{ ticket: Ticket }>(`/api/tickets/${id}`);
      return res.data.ticket;
    },
  });

  return (
    <div className="min-h-[calc(100svh-4rem)] bg-gray-50 dark:bg-gray-950">
      <div className="mx-auto max-w-300 px-6 py-10">
        <BackLink to="/tickets">Back to tickets</BackLink>

        {isError && (
          <ErrorMessage className="mt-6">Could not load this ticket.</ErrorMessage>
        )}

        {isPending && !isError && <TicketDetailSkeleton />}

        {data && (
          <div className="mt-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_1fr]">
              <div className="flex flex-col gap-6">
                <TicketSummary ticket={data} />
                <ReplyThread ticket={data} />
                <ReplyForm ticket={data} />
              </div>

              <UpdateTicket ticket={data} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
