import { useState } from "react";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import type { TicketStatus } from "core";
import { Card, CardAccentBar, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { STATUS_META } from "@/lib/ticketMeta";
import { cn } from "@/lib/utils";
import { ErrorMessage } from "./ErrorMessage";

interface StatusCount {
  status: TicketStatus;
  count: number;
}

const SIZE = 180;
const CENTER = SIZE / 2;
const RADIUS = 62;
const STROKE_WIDTH = 26;
const GAP_LENGTH = 3;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface Segment {
  status: TicketStatus;
  count: number;
  fraction: number;
  dashArray: string;
  dashOffset: number;
  midAngleDeg: number;
}

function computeSegments(rows: StatusCount[], total: number): Segment[] {
  let cumulative = 0;
  const visible = rows.filter((r) => r.count > 0);

  return rows.map((row) => {
    const fraction = total > 0 ? row.count / total : 0;
    const length = fraction * CIRCUMFERENCE;
    const gap = row.count > 0 && visible.length > 1 ? GAP_LENGTH : 0;
    const visibleLength = Math.max(0, length - gap);
    const midAngleDeg = total > 0 ? ((cumulative + length / 2) / CIRCUMFERENCE) * 360 : 0;

    const segment: Segment = {
      status: row.status,
      count: row.count,
      fraction,
      dashArray: `${visibleLength} ${CIRCUMFERENCE - visibleLength}`,
      dashOffset: -cumulative,
      midAngleDeg,
    };
    cumulative += length;
    return segment;
  });
}

// Point on the ring's centerline at `angleDeg` clockwise from 12 o'clock.
function pointOnRing(angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: CENTER + RADIUS * Math.sin(rad), y: CENTER - RADIUS * Math.cos(rad) };
}

function StatusTable({ rows, total }: { rows: StatusCount[]; total: number }) {
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <table className="w-full text-sm">
        <thead className="bg-card">
          <tr className="border-b border-border text-left text-muted-foreground">
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Tickets</th>
            <th className="px-3 py-2 font-medium">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.status} className="border-b border-border last:border-0">
              <td className="px-3 py-1.5">{STATUS_META[row.status].label}</td>
              <td className="px-3 py-1.5 tabular-nums">{row.count.toLocaleString()}</td>
              <td className="px-3 py-1.5 tabular-nums">{total > 0 ? `${((row.count / total) * 100).toFixed(1)}%` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TicketsByStatusChartInner({ rows }: { rows: StatusCount[] }) {
  const [hovered, setHovered] = useState<TicketStatus | null>(null);
  const [showTable, setShowTable] = useState(false);

  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const segments = computeSegments(rows, total);
  const hoveredSegment = segments.find((s) => s.status === hovered) ?? null;

  return (
    <Card>
      <CardAccentBar className="bg-gradient-to-r from-signal-urgent via-signal-ai to-signal-resolved" />
      <CardHeader>
        <CardTitle>Tickets by Status</CardTitle>
        <CardDescription>Current queue composition</CardDescription>
        <CardAction>
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            {showTable ? "View as chart" : "View as table"}
          </button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {showTable ? (
          <StatusTable rows={rows} total={total} />
        ) : (
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-center">
            <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
              <svg width={SIZE} height={SIZE} className="-rotate-90">
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  fill="none"
                  strokeWidth={STROKE_WIDTH}
                  className="stroke-muted"
                />
                {segments.map((segment) =>
                  segment.count > 0 ? (
                    <circle
                      key={segment.status}
                      cx={CENTER}
                      cy={CENTER}
                      r={RADIUS}
                      fill="none"
                      strokeWidth={STROKE_WIDTH}
                      strokeDasharray={segment.dashArray}
                      strokeDashoffset={segment.dashOffset}
                      strokeLinecap="butt"
                      className={cn(
                        STATUS_META[segment.status].dotClassName.replace("bg-", "stroke-"),
                        "transition-opacity",
                        hovered !== null && hovered !== segment.status && "opacity-40",
                      )}
                      tabIndex={0}
                      role="img"
                      aria-label={`${STATUS_META[segment.status].label}: ${segment.count} ticket${segment.count === 1 ? "" : "s"}`}
                      onMouseEnter={() => setHovered(segment.status)}
                      onMouseLeave={() => setHovered(null)}
                      onFocus={() => setHovered(segment.status)}
                      onBlur={() => setHovered(null)}
                    />
                  ) : null,
                )}
              </svg>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-heading text-2xl font-semibold text-foreground">{total.toLocaleString()}</span>
                <span className="text-xs text-muted-foreground">Total</span>
              </div>

              {hoveredSegment && (
                <div
                  className="pointer-events-none absolute z-10 rounded-md border border-border bg-popover px-2.5 py-1.5 text-popover-foreground shadow-md"
                  style={{
                    left: pointOnRing(hoveredSegment.midAngleDeg).x,
                    top: pointOnRing(hoveredSegment.midAngleDeg).y,
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  <p className="text-sm font-semibold whitespace-nowrap">
                    {hoveredSegment.count.toLocaleString()} ticket{hoveredSegment.count === 1 ? "" : "s"}
                  </p>
                  <p className="text-xs whitespace-nowrap text-muted-foreground">
                    {STATUS_META[hoveredSegment.status].label} · {(hoveredSegment.fraction * 100).toFixed(1)}%
                  </p>
                </div>
              )}
            </div>

            <ul className="flex flex-col gap-2">
              {rows.map((row) => (
                <li
                  key={row.status}
                  className="flex items-center gap-2 text-sm"
                  onMouseEnter={() => setHovered(row.status)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <span
                    className={cn("size-2.5 shrink-0 rounded-full", STATUS_META[row.status].dotClassName)}
                    aria-hidden="true"
                  />
                  <span className="text-foreground">{STATUS_META[row.status].label}</span>
                  <span className="tabular-nums text-muted-foreground">{row.count.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TicketsByStatusChart() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["tickets", "stats", "breakdown"],
    queryFn: async () => {
      const res = await axios.get<{ byStatus: StatusCount[]; byCategory: unknown }>("/api/tickets/stats/breakdown");
      return res.data;
    },
    select: (data) => data.byStatus,
  });

  if (isError) {
    return <ErrorMessage icon>Failed to load ticket status breakdown.</ErrorMessage>;
  }

  if (isPending) {
    return <Skeleton className="h-64 w-full" />;
  }

  return <TicketsByStatusChartInner rows={data} />;
}
