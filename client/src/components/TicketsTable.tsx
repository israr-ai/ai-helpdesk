import { useEffect, useState } from "react";
import axios from "axios";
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
  AlertCircleIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronsUpDownIcon,
  SearchIcon,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/components/ui/link";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

const SELECT_CLASSNAME =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-white px-3 text-sm text-gray-700 transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-48 dark:bg-gray-900 dark:text-gray-200";

export interface TicketRow {
  id: string;
  subject: string;
  fromEmail: string;
  fromName: string | null;
  status: TicketStatus;
  category: TicketCategory | null;
  createdAt: string;
}

export const STATUS_VARIANTS: Record<TicketStatus, "default" | "secondary" | "outline"> = {
  open: "default",
  resolved: "secondary",
  closed: "outline",
};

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
    cell: (info) => (
      <Link to={`/tickets/${info.row.original.id}`}>{info.getValue()}</Link>
    ),
  }),
  columnHelper.accessor("fromName", {
    id: "fromName",
    header: "Sender",
    cell: (info) => {
      const ticket = info.row.original;
      return (
        <div className="text-sm">
          <div className="text-gray-900 dark:text-gray-100">{ticket.fromName ?? "—"}</div>
          <div className="text-gray-500 dark:text-gray-400">{ticket.fromEmail}</div>
        </div>
      );
    },
  }),
  columnHelper.accessor("status", {
    header: "Status",
    cell: (info) => (
      <Badge variant={STATUS_VARIANTS[info.getValue()]} className="capitalize">
        {info.getValue()}
      </Badge>
    ),
  }),
  columnHelper.accessor("category", {
    header: "Category",
    cell: (info) => {
      const category = info.getValue();
      return category ? (
        <Badge variant="secondary">{formatCategory(category)}</Badge>
      ) : (
        <span className="text-sm text-gray-500 dark:text-gray-400">—</span>
      );
    },
  }),
  columnHelper.accessor("createdAt", {
    header: "Created",
    cell: (info) => (
      <span className="text-sm text-gray-500 dark:text-gray-400">
        {new Date(info.getValue()).toLocaleDateString()}
      </span>
    ),
  }),
];

const EMPTY_TICKETS: TicketRow[] = [];

export function TicketsTable() {
  const [sorting, setSorting] = useState<SortingState>([{ id: "createdAt", desc: true }]);
  const sort = sorting[0];

  const [statusFilter, setStatusFilter] = useState<TicketStatus | "">("");
  const [categoryFilter, setCategoryFilter] = useState<TicketCategory | typeof UNCATEGORIZED | "">(
    "",
  );
  const [senderInput, setSenderInput] = useState("");
  const [senderFilter, setSenderFilter] = useState("");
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
      <Alert variant="destructive" className="mt-6">
        <AlertCircleIcon />
        <AlertDescription>Could not load tickets.</AlertDescription>
      </Alert>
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
            className="h-10 w-full bg-white pl-9 dark:bg-gray-900"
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

      <div className="mt-6 border-t border-gray-200 dark:border-gray-800" />

      <div className="mt-6 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
          <thead className="bg-gray-100 dark:bg-gray-900">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const isSorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      className={cn(
                        "px-4 py-3 text-left text-xs font-medium tracking-wide uppercase transition-colors",
                        isSorted ? "text-primary" : "text-gray-500 dark:text-gray-400",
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
                            <ArrowUpIcon className="size-3.5 text-primary" />
                          ) : isSorted === "desc" ? (
                            <ArrowDownIcon className="size-3.5 text-primary" />
                          ) : (
                            <ChevronsUpDownIcon className="size-3.5 text-gray-400 opacity-60 transition-opacity group-hover:opacity-100 dark:text-gray-500" />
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
          <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-800 dark:bg-gray-900">
            {isPending &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {columns.map((_, columnIndex) => (
                    <td key={columnIndex} className="px-4 py-3">
                      <Skeleton className="h-4 w-24" />
                    </td>
                  ))}
                </tr>
              ))}

            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}

            {!isPending && tickets.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400"
                >
                  No tickets found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className="text-sm text-gray-500 dark:text-gray-400">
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
