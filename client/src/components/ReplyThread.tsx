import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { ReplySenderType } from "core";
import { AiTag } from "@/components/AiTag";
import type { TicketReply } from "@/components/ReplyForm";
import { SanitizedHtml } from "@/components/SanitizedHtml";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Ticket } from "@/types/ticket";

const SENDER_TYPE_LABELS: Record<ReplySenderType, string> = {
  [ReplySenderType.agent]: "Agent",
  [ReplySenderType.customer]: "Customer",
};

const SENDER_TYPE_VARIANTS: Record<ReplySenderType, "default" | "outline"> = {
  [ReplySenderType.agent]: "default",
  [ReplySenderType.customer]: "outline",
};

// The AI auto-resolve pipeline attributes its replies to a dedicated "AI"
// account (see server/src/lib/aiAgentUser.ts) — there's no separate flag on
// the reply itself, so this is the one place that has to check the name.
function isAiAuthored(reply: TicketReply): boolean {
  return reply.senderType === ReplySenderType.agent && reply.author.name === "AI";
}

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
      <h2 className="text-sm font-medium text-foreground">
        Replies{replies.length > 0 && ` (${replies.length})`}
      </h2>

      {isPending && (
        <div className="mt-4 flex flex-col gap-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      )}

      {!isPending && replies.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">No replies yet.</p>
      )}

      {!isPending && replies.length > 0 && (
        <ul className="mt-4 flex flex-col gap-4">
          {replies.map((reply) => {
            const aiAuthored = isAiAuthored(reply);
            return (
              <li
                key={reply.id}
                className={cn(
                  "rounded-xl border p-4",
                  aiAuthored ? "border-dashed border-signal-ai/40 bg-signal-ai/[0.06]" : "border-border bg-card",
                )}
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    {aiAuthored ? (
                      <AiTag>AI Assistant</AiTag>
                    ) : (
                      <>
                        <span className="font-medium text-foreground">{reply.author.name}</span>
                        <Badge variant={SENDER_TYPE_VARIANTS[reply.senderType]}>
                          {SENDER_TYPE_LABELS[reply.senderType]}
                        </Badge>
                      </>
                    )}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {new Date(reply.createdAt).toLocaleString()}
                  </span>
                </div>
                <SanitizedHtml
                  html={reply.bodyHtml}
                  className="mt-1.5 text-sm whitespace-pre-wrap text-foreground [&_a]:text-signal-ai [&_a]:underline [&_a]:underline-offset-2"
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
