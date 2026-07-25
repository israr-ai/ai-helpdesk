import { useState } from "react";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { EMAIL_DIRECTIONS, type EmailDirection } from "core";
import { ArrowDownLeftIcon, ArrowUpRightIcon } from "lucide-react";
import { AiTag } from "@/components/AiTag";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Button } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTicketRef } from "@/lib/ticketMeta";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

const SELECT_CLASSNAME =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-3 text-sm text-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-48";

export interface EmailLogRow {
  id: string;
  ticketId: string;
  subject: string;
  fromEmail: string;
  fromName: string | null;
  direction: EmailDirection;
  body: string;
  authorName: string | null;
  isAi: boolean;
  createdAt: string;
}

const DIRECTION_META: Record<EmailDirection, { label: string; icon: typeof ArrowDownLeftIcon; className: string }> = {
  inbound: {
    label: "Inbound",
    icon: ArrowDownLeftIcon,
    className: "bg-foreground/10 text-foreground",
  },
  outbound: {
    label: "Outbound",
    icon: ArrowUpRightIcon,
    className: "bg-secondary text-muted-foreground",
  },
};

const EMPTY_EMAILS: EmailLogRow[] = [];

export function EmailLogTable() {
  const [direction, setDirection] = useState<EmailDirection | "">("");
  const [page, setPage] = useState(1);

  const { data, isPending, isError } = useQuery({
    queryKey: ["emails", direction, page],
    queryFn: async () => {
      const res = await axios.get<{ emails: EmailLogRow[]; total: number }>("/api/emails", {
        params: { page, pageSize: PAGE_SIZE, ...(direction && { direction }) },
      });
      return res.data;
    },
  });

  const emails = data?.emails ?? EMPTY_EMAILS;
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  if (isError) {
    return (
      <ErrorMessage icon className="mt-6">
        Could not load email activity.
      </ErrorMessage>
    );
  }

  return (
    <div className="mt-6">
      <select
        value={direction}
        onChange={(e) => {
          setDirection(e.target.value as EmailDirection | "");
          setPage(1);
        }}
        className={SELECT_CLASSNAME}
      >
        <option value="">All Directions</option>
        {EMAIL_DIRECTIONS.map((d) => (
          <option key={d} value={d}>
            {DIRECTION_META[d].label}
          </option>
        ))}
      </select>

      <div className="mt-6 border-t border-border" />

      <div className="mt-6 overflow-hidden rounded-xl border border-border">
        <table className="min-w-full divide-y divide-border">
          <thead className="bg-secondary/60">
            <tr>
              <th className="px-4 py-2.5 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Direction
              </th>
              <th className="px-4 py-2.5 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Message
              </th>
              <th className="px-4 py-2.5 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Contact
              </th>
              <th className="px-4 py-2.5 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Sent By
              </th>
              <th className="px-4 py-2.5 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Date
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {isPending &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 5 }).map((_, columnIndex) => (
                    <td key={columnIndex} className="px-4 py-2.5">
                      <Skeleton className="h-4 w-24" />
                    </td>
                  ))}
                </tr>
              ))}

            {emails.map((email) => {
              const meta = DIRECTION_META[email.direction];
              return (
                <tr key={email.id} className="transition-colors hover:bg-secondary/40">
                  <td className="px-4 py-2.5">
                    <span
                      className={cn(
                        "inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-xs font-medium",
                        meta.className,
                      )}
                    >
                      <meta.icon className="size-3" />
                      {meta.label}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <Link to={`/tickets/${email.ticketId}`}>{email.subject}</Link>
                      <span className="font-mono text-xs text-muted-foreground">
                        {formatTicketRef(email.ticketId)}
                      </span>
                    </div>
                    <div className="mt-0.5 line-clamp-1 max-w-md text-xs text-muted-foreground">{email.body}</div>
                  </td>
                  <td className="px-4 py-2.5 text-sm">
                    <div className="text-foreground">{email.fromName ?? "—"}</div>
                    <div className="text-muted-foreground">{email.fromEmail}</div>
                  </td>
                  <td className="px-4 py-2.5 text-sm">
                    {email.direction === "inbound" ? (
                      <span className="text-muted-foreground">Customer</span>
                    ) : email.isAi ? (
                      <AiTag>{email.authorName ?? "AI"}</AiTag>
                    ) : (
                      <span className="text-foreground">{email.authorName}</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                    {new Date(email.createdAt).toLocaleString()}
                  </td>
                </tr>
              );
            })}

            {!isPending && emails.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-sm text-muted-foreground">
                  No email activity found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className="font-mono text-xs text-muted-foreground">
          Page {page} of {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
