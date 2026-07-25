import { useEffect, useState } from "react";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { TICKET_STATUSES, TicketCategory, UNCATEGORIZED, type TicketStatus } from "core";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronsUpDownIcon,
  SearchIcon,
} from "lucide-react";
import { ErrorMessage } from "@/components/ErrorMessage";
import { StatusDot } from "@/components/StatusDot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/components/ui/link";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTicketRef, STATUS_META } from "@/lib/ticketMeta";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

const SELECT_CLASSNAME =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-3 text-sm text-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-48";

export interface TicketRow {
  id: string;
  subject: string;
  fromEmail: string;
  fromName: string | null;
  status: TicketStatus;
  category: TicketCategory | null;
  createdAt: string;
}

const CATEGORY_LABELS: Record<TicketCategory, string> = {
  [TicketCategory.general_question]: "General Question",
  [TicketCategory.technical_question]: "Technical Question",
  [TicketCategory.refund_request]: "Refund Request",
};

export function formatCategory(category: TicketCategory) {
  return CATEGORY_LABELS[category];
}

const columnHelper = createColumnHelper<TicketRow>();

const columns = [
  columnHelper.accessor("subject", {
    header: "Subject",
    cell: (info) => {
      const ticket = info.row.original;
      return (
        <div className="flex items-center gap-2">
          <Link to={`/tickets/${ticket.id}`}>{info.getValue()}</Link>
          <span className="font-mono text-xs text-muted-foreground">{formatTicketRef(ticket.id)}</span>
        </div>
      );
    },
  }),
  columnHelper.accessor("fromName", {
    id: "fromName",
    header: "Sender",
    cell: (info) => {
      const ticket = info.row.original;
      return (
        <div className="text-sm">
          <div className="text-foreground">{ticket.fromName ?? "—"}</div>
          <div className="text-muted-foreground">{ticket.fromEmail}</div>
        </div>
      );
    },
  }),
  columnHelper.accessor("status", {
    header: "Status",
    cell: (info) => {
      const status = info.getValue();
      const meta = STATUS_META[status];
      return (
        <span
          className={cn(
            "inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-xs font-medium",
            meta.pillClassName,
          )}
        >
          <StatusDot status={status} size="xs" />
          {meta.label}
        </span>
      );
    },
  }),
  columnHelper.accessor("category", {
    header: "Category",
    cell: (info) => {
      const category = info.getValue();
      return category ? (
        <Badge variant="secondary">{formatCategory(category)}</Badge>
      ) : (
        <span className="text-xs text-muted-foreground">—</span>
      );
    },
  }),
  columnHelper.accessor("createdAt", {
    header: "Created",
    cell: (info) => (
      <span className="font-mono text-xs text-muted-foreground">
        {new Date(info.getValue()).toLocaleDateString()}
      </span>
    ),
  }),
];

const EMPTY_TICKETS: TicketRow[] = [];

export function TicketsTable() {
  // Lets links from elsewhere (e.g. the Contacts directory) land here pre-filtered
  // to a single sender, e.g. /tickets?sender=jane@example.com.
  const [searchParams] = useSearchParams();
  const initialSender = searchParams.get("sender") ?? "";

  const [sorting, setSorting] = useState<SortingState>([{ id: "createdAt", desc: true }]);
  const sort = sorting[0];

  const [statusFilter, setStatusFilter] = useState<TicketStatus | "">("");
  const [categoryFilter, setCategoryFilter] = useState<TicketCategory | typeof UNCATEGORIZED | "">(
    "",
  );
  const [senderInput, setSenderInput] = useState(initialSender);
  const [senderFilter, setSenderFilter] = useState(initialSender);
  const [page, setPage] = useState(1);

  // Debounce the free-text sender search so it doesn't fire a request per keystroke.
  useEffect(() => {
    const timeout = setTimeout(() => setSenderFilter(senderInput.trim()), 300);
    return () => clearTimeout(timeout);
  }, [senderInput]);

  // Any change to filters (sorting handled separately below) invalidates the current page.
  useEffect(() => {
    setPage(1);
  }, [statusFilter, categoryFilter, senderFilter]);

  const {
    data,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["tickets", sort, statusFilter, categoryFilter, senderFilter, page],
    queryFn: async () => {
      const res = await axios.get<{ tickets: TicketRow[]; total: number }>("/api/tickets", {
        params: {
          page,
          pageSize: PAGE_SIZE,
          ...(sort && { sortBy: sort.id, sortOrder: sort.desc ? "desc" : "asc" }),
          ...(statusFilter && { status: statusFilter }),
          ...(categoryFilter && { category: categoryFilter }),
          ...(senderFilter && { sender: senderFilter }),
        },
      });
      return res.data;
    },
  });

  const tickets = data?.tickets ?? EMPTY_TICKETS;
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  const table = useReactTable({
    data: tickets,
    columns,
    state: { sorting },
    onSortingChange: (updater) => {
      setSorting(updater);
      setPage(1);
    },
    manualSorting: true,
    enableMultiSort: false,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
  });

  if (isError) {
    return (
      <ErrorMessage icon className="mt-6">
        Could not load tickets.
      </ErrorMessage>
    );
  }

  return (
    <div className="mt-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search tickets..."
            value={senderInput}
            onChange={(e) => setSenderInput(e.target.value)}
            className="h-10 w-full pl-9"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TicketStatus | "")}
          className={SELECT_CLASSNAME}
        >
          <option value="">All Statuses</option>
          {TICKET_STATUSES.map((status) => (
            <option key={status} value={status} className="capitalize">
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as TicketCategory | typeof UNCATEGORIZED | "")
          }
          className={SELECT_CLASSNAME}
        >
          <option value="">All Categories</option>
          {Object.values(TicketCategory).map((category) => (
            <option key={category} value={category}>
              {formatCategory(category)}
            </option>
          ))}
          <option value={UNCATEGORIZED}>Uncategorized</option>
        </select>
      </div>

      <div className="mt-6 border-t border-border" />

      <div className="mt-6 overflow-hidden rounded-xl border border-border">
        <table className="min-w-full divide-y divide-border">
          <thead className="bg-secondary/60">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const isSorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      className={cn(
                        "px-4 py-2.5 text-left font-mono text-xs font-medium tracking-wide uppercase transition-colors",
                        isSorted ? "text-signal-ai" : "text-muted-foreground",
                      )}
                    >
                      {header.column.getCanSort() ? (
                        <button
                          type="button"
                          className="group flex items-center gap-1.5 outline-none"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {isSorted === "asc" ? (
                            <ArrowUpIcon className="size-3.5 text-signal-ai" />
                          ) : isSorted === "desc" ? (
                            <ArrowDownIcon className="size-3.5 text-signal-ai" />
                          ) : (
                            <ChevronsUpDownIcon className="size-3.5 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {isPending &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {columns.map((_, columnIndex) => (
                    <td key={columnIndex} className="px-4 py-2.5">
                      <Skeleton className="h-4 w-24" />
                    </td>
                  ))}
                </tr>
              ))}

            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-secondary/40">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-2">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}

            {!isPending && tickets.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-6 text-center text-sm text-muted-foreground"
                >
                  No tickets found.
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
