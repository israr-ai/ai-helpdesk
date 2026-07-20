import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { ReplySenderType } from "core";
import type { TicketReply } from "@/components/ReplyForm";
import { SanitizedHtml } from "@/components/SanitizedHtml";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { Ticket } from "@/types/ticket";

const SENDER_TYPE_LABELS: Record<ReplySenderType, string> = {
  [ReplySenderType.agent]: "Agent",
  [ReplySenderType.customer]: "Customer",
};

const SENDER_TYPE_VARIANTS: Record<ReplySenderType, "default" | "outline"> = {
  [ReplySenderType.agent]: "default",
  [ReplySenderType.customer]: "outline",
};

interface ReplyThreadProps {
  ticket: Ticket;
}

export function ReplyThread({ ticket }: ReplyThreadProps) {
  const { data, isPending } = useQuery({
    queryKey: ["ticket-replies", ticket.id],
    queryFn: async () => {
      const res = await axios.get<{ replies: TicketReply[] }>(
        `/api/tickets/${ticket.id}/replies`,
      );
      return res.data.replies;
    },
  });

  const replies = data ?? [];

  return (
    <div>
      <h2 className="text-sm font-medium text-gray-900 dark:text-gray-100">
        Replies{replies.length > 0 && ` (${replies.length})`}
      </h2>

      {isPending && (
        <div className="mt-4 flex flex-col gap-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      )}

      {!isPending && replies.length === 0 && (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">No replies yet.</p>
      )}

      {!isPending && replies.length > 0 && (
        <ul className="mt-4 flex flex-col gap-4">
          {replies.map((reply) => (
            <li
              key={reply.id}
              className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"
            >
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="font-medium text-gray-900 dark:text-gray-100">
                    {reply.author.name}
                  </span>
                  <Badge variant={SENDER_TYPE_VARIANTS[reply.senderType]}>
                    {SENDER_TYPE_LABELS[reply.senderType]}
                  </Badge>
                </span>
                <span className="text-gray-500 dark:text-gray-400">
                  {new Date(reply.createdAt).toLocaleString()}
                </span>
              </div>
              <SanitizedHtml
                html={reply.bodyHtml}
                className="mt-1.5 text-sm whitespace-pre-wrap text-gray-700 dark:text-gray-300"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
