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
import { TicketCategory, UNCATEGORIZED, type TicketStatus } from "core";
import { AlertCircleIcon, ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const SELECT_CLASSNAME =
  "h-8 w-44 min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export interface TicketRow {
  id: string;
  subject: string;
  fromEmail: string;
  fromName: string | null;
  status: TicketStatus;
  category: TicketCategory | null;
  createdAt: string;
}

const STATUS_VARIANTS: Record<TicketStatus, "default" | "secondary" | "outline"> = {
  open: "default",
  resolved: "secondary",
  closed: "outline",
};

function formatCategory(category: TicketCategory) {
  return category
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const columnHelper = createColumnHelper<TicketRow>();

const columns = [
  columnHelper.accessor("subject", {
    header: "Subject",
    cell: (info) => (
      <span className="text-sm text-gray-900 dark:text-gray-100">{info.getValue()}</span>
    ),
  }),
  columnHelper.display({
    id: "sender",
    header: "Sender",
    enableSorting: false,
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

  // Debounce the free-text sender search so it doesn't fire a request per keystroke.
  useEffect(() => {
    const timeout = setTimeout(() => setSenderFilter(senderInput.trim()), 300);
    return () => clearTimeout(timeout);
  }, [senderInput]);

  const {
    data: tickets,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["tickets", sort, statusFilter, categoryFilter, senderFilter],
    queryFn: async () => {
      const res = await axios.get<{ tickets: TicketRow[] }>("/api/tickets", {
        params: {
          ...(sort && { sortBy: sort.id, sortOrder: sort.desc ? "desc" : "asc" }),
          ...(statusFilter && { status: statusFilter }),
          ...(categoryFilter && { category: categoryFilter }),
          ...(senderFilter && { sender: senderFilter }),
        },
      });
      return res.data.tickets;
    },
  });

  const table = useReactTable({
    data: tickets ?? EMPTY_TICKETS,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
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
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="text"
          placeholder="Search sender name or email…"
          value={senderInput}
          onChange={(e) => setSenderInput(e.target.value)}
          className="h-8 w-64"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TicketStatus | "")}
          className={SELECT_CLASSNAME}
        >
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as TicketCategory | typeof UNCATEGORIZED | "")
          }
          className={SELECT_CLASSNAME}
        >
          <option value="">All categories</option>
          <option value={TicketCategory.general_question}>
            {formatCategory(TicketCategory.general_question)}
          </option>
          <option value={TicketCategory.technical_question}>
            {formatCategory(TicketCategory.technical_question)}
          </option>
          <option value={TicketCategory.refund_request}>
            {formatCategory(TicketCategory.refund_request)}
          </option>
          <option value={UNCATEGORIZED}>Uncategorized</option>
        </select>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
          <thead className="bg-gray-100 dark:bg-gray-900">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400"
                  >
                    {header.column.getCanSort() ? (
                      <button
                        type="button"
                        className="flex items-center gap-1"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getIsSorted() === "asc" ? (
                          <ArrowUpIcon className="size-3" />
                        ) : header.column.getIsSorted() === "desc" ? (
                          <ArrowDownIcon className="size-3" />
                        ) : (
                          <ChevronsUpDownIcon className="size-3 opacity-40" />
                        )}
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                ))}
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

            {tickets?.length === 0 && (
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
    </div>
  );
}
