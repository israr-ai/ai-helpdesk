import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { TicketCategory, UNCATEGORIZED } from "core";
import { formatCategory } from "@/components/TicketsTable";
import { Card, CardAccentBar, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorMessage } from "./ErrorMessage";

interface CategoryCount {
  category: TicketCategory | typeof UNCATEGORIZED;
  count: number;
}

function categoryLabel(category: CategoryCount["category"]): string {
  return category === UNCATEGORIZED ? "Uncategorized" : formatCategory(category);
}

function CategoryBreakdownInner({ rows }: { rows: CategoryCount[] }) {
  const sorted = [...rows].sort((a, b) => b.count - a.count);
  const maxCount = Math.max(1, ...sorted.map((r) => r.count));

  return (
    <Card>
      <CardAccentBar className="bg-primary" />
      <CardHeader>
        <CardTitle>Tickets by Category</CardTitle>
        <CardDescription>All-time breakdown</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-3">
          {sorted.map((row) => (
            <li key={row.category}>
              <div className="mb-1 flex items-baseline justify-between text-sm">
                <span className="text-foreground">{categoryLabel(row.category)}</span>
                <span className="tabular-nums text-muted-foreground">{row.count.toLocaleString()}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(row.count / maxCount) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function CategoryBreakdown() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["tickets", "stats", "breakdown"],
    queryFn: async () => {
      const res = await axios.get<{ byStatus: unknown; byCategory: CategoryCount[] }>("/api/tickets/stats/breakdown");
      return res.data;
    },
    select: (data) => data.byCategory,
  });

  if (isError) {
    return <ErrorMessage icon>Failed to load category breakdown.</ErrorMessage>;
  }

  if (isPending) {
    return <Skeleton className="h-64 w-full" />;
  }

  return <CategoryBreakdownInner rows={data} />;
}
