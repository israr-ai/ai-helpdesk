import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { CardAccentBar } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ErrorMessage } from "./ErrorMessage";

interface TicketStats {
  totalTickets: number;
  openTickets: number;
  resolvedByAiCount: number;
  resolvedByAiPercentage: number;
  averageResolutionTimeMs: number | null;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;

  const totalMinutes = Math.round(ms / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}m`;

  const totalHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (totalHours < 24) return minutes ? `${totalHours}h ${minutes}m` : `${totalHours}h`;

  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return hours ? `${days}d ${hours}h` : `${days}d`;
}

const STAT_TILES: {
  key: keyof TicketStats | "averageResolutionTime";
  label: string;
  format: (stats: TicketStats) => string;
  dotClassName: string;
}[] = [
  {
    key: "totalTickets",
    label: "Total Tickets",
    format: (s) => s.totalTickets.toLocaleString(),
    dotClassName: "bg-foreground",
  },
  {
    key: "openTickets",
    label: "Open Tickets",
    format: (s) => s.openTickets.toLocaleString(),
    dotClassName: "bg-signal-urgent",
  },
  {
    key: "resolvedByAiCount",
    label: "Resolved by AI",
    format: (s) => s.resolvedByAiCount.toLocaleString(),
    dotClassName: "bg-signal-ai",
  },
  {
    key: "resolvedByAiPercentage",
    label: "% Resolved by AI",
    format: (s) => `${s.resolvedByAiPercentage.toFixed(1)}%`,
    dotClassName: "bg-signal-ai",
  },
  {
    key: "averageResolutionTime",
    label: "Avg. Resolution Time",
    format: (s) => (s.averageResolutionTimeMs === null ? "—" : formatDuration(s.averageResolutionTimeMs)),
    dotClassName: "bg-signal-resolved",
  },
];

export function DashboardStats() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["tickets", "stats"],
    queryFn: async () => {
      const res = await axios.get<TicketStats>("/api/tickets/stats");
      return res.data;
    },
  });

  if (isError) {
    return <ErrorMessage icon>Failed to load ticket stats.</ErrorMessage>;
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {STAT_TILES.map((tile) => (
        <div
          key={tile.key}
          className="relative overflow-hidden rounded-lg border border-border bg-card px-4 py-3.5"
        >
          <CardAccentBar className={tile.dotClassName} />
          <div className="flex items-center gap-1.5">
            <span className={cn("size-1.5 rounded-full", tile.dotClassName)} aria-hidden="true" />
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {tile.label}
            </span>
          </div>
          {isPending ? (
            <Skeleton className="mt-2 h-8 w-20" />
          ) : (
            <p className="mt-1 font-heading text-2xl font-semibold tabular-nums text-foreground">
              {tile.format(data)}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
