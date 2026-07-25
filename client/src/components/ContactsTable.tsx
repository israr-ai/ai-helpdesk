import { useEffect, useState } from "react";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import type { TicketStatus } from "core";
import { SearchIcon, TicketIcon } from "lucide-react";
import { ErrorMessage } from "@/components/ErrorMessage";
import { StatusDot } from "@/components/StatusDot";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/components/ui/link";
import { Skeleton } from "@/components/ui/skeleton";
import { STATUS_META } from "@/lib/ticketMeta";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

export interface ContactRow {
  email: string;
  name: string | null;
  ticketCount: number;
  lastContactAt: string;
  lastStatus: TicketStatus;
}

const EMPTY_CONTACTS: ContactRow[] = [];

export function ContactsTable() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const { data, isPending, isError } = useQuery({
    queryKey: ["contacts", search, page],
    queryFn: async () => {
      const res = await axios.get<{ contacts: ContactRow[]; total: number }>("/api/contacts", {
        params: { page, pageSize: PAGE_SIZE, ...(search && { search }) },
      });
      return res.data;
    },
  });

  const contacts = data?.contacts ?? EMPTY_CONTACTS;
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  if (isError) {
    return (
      <ErrorMessage icon className="mt-6">
        Could not load contacts.
      </ErrorMessage>
    );
  }

  return (
    <div className="mt-6">
      <div className="relative w-full sm:max-w-xs">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search contacts..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="h-10 w-full pl-9"
        />
      </div>

      <div className="mt-6 border-t border-border" />

      <div className="mt-6 overflow-hidden rounded-xl border border-border">
        <table className="min-w-full divide-y divide-border">
          <thead className="bg-secondary/60">
            <tr>
              <th className="px-4 py-2.5 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Contact
              </th>
              <th className="px-4 py-2.5 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Tickets
              </th>
              <th className="px-4 py-2.5 text-left font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Last Contact
              </th>
              <th className="px-4 py-2.5 text-right font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {isPending &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 4 }).map((_, columnIndex) => (
                    <td key={columnIndex} className="px-4 py-2.5">
                      <Skeleton className="h-4 w-24" />
                    </td>
                  ))}
                </tr>
              ))}

            {contacts.map((contact) => (
              <tr key={contact.email} className="transition-colors hover:bg-secondary/40">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary font-heading text-sm font-medium text-foreground ring-1 ring-border">
                      {(contact.name ?? contact.email).charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm text-foreground">{contact.name ?? "—"}</div>
                      <div className="truncate text-sm text-muted-foreground">{contact.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={cn(
                      "inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-xs font-medium",
                      STATUS_META[contact.lastStatus].pillClassName,
                    )}
                  >
                    <StatusDot status={contact.lastStatus} size="xs" />
                    {contact.ticketCount} ticket{contact.ticketCount === 1 ? "" : "s"}
                  </span>
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                  {new Date(contact.lastContactAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <Link
                    to={`/tickets?sender=${encodeURIComponent(contact.email)}`}
                    variant="accent"
                    className="inline-flex items-center gap-1.5"
                  >
                    <TicketIcon className="size-3.5" />
                    View tickets
                  </Link>
                </td>
              </tr>
            ))}

            {!isPending && contacts.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-sm text-muted-foreground">
                  No contacts found.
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
