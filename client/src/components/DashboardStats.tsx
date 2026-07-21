import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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
}[] = [
  { key: "totalTickets", label: "Total Tickets", format: (s) => s.totalTickets.toLocaleString() },
  { key: "openTickets", label: "Open Tickets", format: (s) => s.openTickets.toLocaleString() },
  {
    key: "resolvedByAiCount",
    label: "Resolved by AI",
    format: (s) => s.resolvedByAiCount.toLocaleString(),
  },
  {
    key: "resolvedByAiPercentage",
    label: "% Resolved by AI",
    format: (s) => `${s.resolvedByAiPercentage.toFixed(1)}%`,
  },
  {
    key: "averageResolutionTime",
    label: "Avg. Resolution Time",
    format: (s) => (s.averageResolutionTimeMs === null ? "—" : formatDuration(s.averageResolutionTimeMs)),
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
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {STAT_TILES.map((tile) => (
        <Card key={tile.key}>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">{tile.label}</CardTitle>
          </CardHeader>
          <CardContent>
            {isPending ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <p className="text-2xl font-semibold text-foreground">{tile.format(data)}</p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
