import { useLayoutEffect, useRef, useState } from "react";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { Card, CardAccentBar, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { type DailyCount, formatFullLabel, formatShortLabel, niceScale } from "@/lib/chartUtils";
import { ErrorMessage } from "./ErrorMessage";

const PLOT_HEIGHT = 200;
const AXIS_BAND_HEIGHT = 24;
const Y_AXIS_WIDTH = 36;
const GRIDLINE_STEPS = 4;
const FALLBACK_WIDTH = 600;
const LABEL_INTERVAL = 5;
const END_MARKER_RADIUS = 5;

interface TrendPoint {
  date: string;
  total: number;
}

function toCumulative(days: DailyCount[]): TrendPoint[] {
  let running = 0;
  return days.map((day) => {
    running += day.count;
    return { date: day.date, total: running };
  });
}

interface PointLayout {
  point: TrendPoint;
  x: number;
  y: number;
  bandX: number;
}

function computeLayout(points: TrendPoint[], width: number) {
  const plotWidth = Math.max(0, width - Y_AXIS_WIDTH);
  const bandWidth = points.length > 1 ? plotWidth / (points.length - 1) : plotWidth;
  const scale = niceScale(Math.max(...points.map((p) => p.total)), GRIDLINE_STEPS);

  const layout: PointLayout[] = points.map((point, i) => {
    const x = Y_AXIS_WIDTH + i * bandWidth;
    const y = scale.max > 0 ? PLOT_HEIGHT - (point.total / scale.max) * PLOT_HEIGHT : PLOT_HEIGHT;
    return { point, x, y, bandX: x - bandWidth / 2 };
  });

  const linePath = layout.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaPath = `${linePath} L ${layout[layout.length - 1].x} ${PLOT_HEIGHT} L ${layout[0].x} ${PLOT_HEIGHT} Z`;

  return { bandWidth, scale, layout, linePath, areaPath };
}

function ChartTooltip({ point, containerWidth }: { point: PointLayout; containerWidth: number }) {
  const clampedLeft = Math.min(Math.max(point.x, 56), containerWidth - 56);

  return (
    <div
      className="pointer-events-none absolute z-10 rounded-md border border-border bg-popover px-2.5 py-1.5 text-popover-foreground shadow-md"
      style={{ left: clampedLeft, top: point.y, transform: "translate(-50%, calc(-100% - 8px))" }}
    >
      <p className="text-sm font-semibold whitespace-nowrap">{point.point.total.toLocaleString()} total</p>
      <p className="text-xs whitespace-nowrap text-muted-foreground">{formatFullLabel(point.point.date)}</p>
    </div>
  );
}

function TrendTable({ points }: { points: TrendPoint[] }) {
  return (
    <div className="max-h-64 overflow-y-auto rounded-md border border-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card">
          <tr className="border-b border-border text-left text-muted-foreground">
            <th className="px-3 py-2 font-medium">Date</th>
            <th className="px-3 py-2 font-medium">Cumulative Tickets</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.date} className="border-b border-border last:border-0">
              <td className="px-3 py-1.5">{formatFullLabel(point.date)}</td>
              <td className="px-3 py-1.5 tabular-nums">{point.total.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TicketsTrendChartInner({ days }: { days: DailyCount[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const measured = entries[0]?.contentRect.width;
      if (measured) setWidth(measured);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const points = toCumulative(days);
  const { bandWidth, scale, layout, linePath, areaPath } = computeLayout(points, width);
  const lastPoint = layout[layout.length - 1];
  const height = PLOT_HEIGHT + AXIS_BAND_HEIGHT;

  return (
    <Card>
      <CardAccentBar className="bg-primary" />
      <CardHeader>
        <CardTitle>Cumulative Tickets</CardTitle>
        <CardDescription>Running total, last 30 days</CardDescription>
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
          <TrendTable points={points} />
        ) : (
          <div ref={containerRef} className="relative w-full" style={{ height }}>
            <svg width={width} height={height} className="overflow-visible">
              {Array.from({ length: GRIDLINE_STEPS + 1 }, (_, i) => {
                const value = scale.step * i;
                const y = PLOT_HEIGHT - (i / GRIDLINE_STEPS) * PLOT_HEIGHT;
                return (
                  <g key={i}>
                    <line
                      x1={Y_AXIS_WIDTH}
                      x2={width}
                      y1={y}
                      y2={y}
                      className="stroke-border"
                      strokeWidth={1}
                    />
                    <text
                      x={Y_AXIS_WIDTH - 8}
                      y={y}
                      textAnchor="end"
                      dominantBaseline="middle"
                      className="fill-muted-foreground text-[10px] tabular-nums"
                    >
                      {Math.round(value).toLocaleString()}
                    </text>
                  </g>
                );
              })}

              {hoveredIndex !== null && (
                <line
                  x1={layout[hoveredIndex].x}
                  x2={layout[hoveredIndex].x}
                  y1={0}
                  y2={PLOT_HEIGHT}
                  className="stroke-foreground/20"
                  strokeWidth={1}
                />
              )}

              <path d={areaPath} className="fill-primary/10" />
              <path d={linePath} className="fill-none stroke-primary" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

              {hoveredIndex !== null && (
                <circle
                  cx={layout[hoveredIndex].x}
                  cy={layout[hoveredIndex].y}
                  r={4}
                  className="fill-primary stroke-card"
                  strokeWidth={2}
                />
              )}

              <circle
                cx={lastPoint.x}
                cy={lastPoint.y}
                r={END_MARKER_RADIUS}
                className="fill-primary stroke-card"
                strokeWidth={2}
              />
              <text
                x={Math.min(lastPoint.x, width - 8)}
                y={Math.max(lastPoint.y - 12, 10)}
                textAnchor="end"
                className="fill-foreground text-[11px] font-semibold tabular-nums"
              >
                {lastPoint.point.total.toLocaleString()}
              </text>

              {layout.map((p, i) => (
                <text
                  key={p.point.date}
                  x={p.x}
                  y={PLOT_HEIGHT + 16}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[10px]"
                  opacity={i % LABEL_INTERVAL === 0 ? 1 : 0}
                >
                  {formatShortLabel(p.point.date)}
                </text>
              ))}

              {layout.map((p, i) => (
                <rect
                  key={p.point.date}
                  x={p.bandX}
                  y={0}
                  width={bandWidth}
                  height={PLOT_HEIGHT}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${formatFullLabel(p.point.date)}: ${p.point.total} tickets total`}
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onFocus={() => setHoveredIndex(i)}
                  onBlur={() => setHoveredIndex(null)}
                />
              ))}
            </svg>

            {hoveredIndex !== null && (
              <ChartTooltip point={layout[hoveredIndex]} containerWidth={width} />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TicketsTrendChart() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["tickets", "stats", "daily"],
    queryFn: async () => {
      const res = await axios.get<{ days: DailyCount[] }>("/api/tickets/stats/daily");
      return res.data.days;
    },
  });

  if (isError) {
    return <ErrorMessage icon>Failed to load ticket trend.</ErrorMessage>;
  }

  if (isPending) {
    return <Skeleton className="h-64 w-full" />;
  }

  return <TicketsTrendChartInner days={data} />;
}
