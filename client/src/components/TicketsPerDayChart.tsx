import { useLayoutEffect, useRef, useState } from "react";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorMessage } from "./ErrorMessage";

interface DailyCount {
  date: string; // "YYYY-MM-DD"
  count: number;
}

const PLOT_HEIGHT = 200;
const AXIS_BAND_HEIGHT = 24;
const Y_AXIS_WIDTH = 36;
const MAX_BAR_WIDTH = 24;
const BAR_GAP = 2;
const BAR_RADIUS = 4;
const GRIDLINE_STEPS = 4;
const FALLBACK_WIDTH = 600;
const LABEL_INTERVAL = 5;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseDay(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

function formatShortLabel(date: string): string {
  const { month, day } = parseDay(date);
  return `${MONTHS[month - 1]} ${day}`;
}

function formatFullLabel(date: string): string {
  const { year, month, day } = parseDay(date);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

// Rounds the max up to a clean number (1/2/5/10 x a power of ten) so gridlines
// land on values like 0/25/50/75/100 instead of the raw data max.
function niceScale(maxValue: number): { max: number; step: number } {
  if (maxValue <= 0) return { max: 4, step: 1 };
  const magnitude = 10 ** Math.floor(Math.log10(maxValue));
  const residual = maxValue / magnitude;
  const niceResidual = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10;
  const max = niceResidual * magnitude;
  return { max, step: max / GRIDLINE_STEPS };
}

// A rectangle with rounded top corners and a square baseline — never a full
// rounded-rect, so bars still read as growing from a shared baseline.
function roundedTopBarPath(x: number, y: number, width: number, height: number, radius: number): string {
  const r = Math.max(0, Math.min(radius, width / 2, height));
  return `M ${x} ${y + height} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} L ${x + width - r} ${y} Q ${x + width} ${y} ${x + width} ${y + r} L ${x + width} ${y + height} Z`;
}

interface BarLayout {
  day: DailyCount;
  bandX: number;
  bandCenterX: number;
  barX: number;
  barWidth: number;
  barY: number;
  barHeight: number;
}

function computeLayout(days: DailyCount[], width: number) {
  const plotWidth = Math.max(0, width - Y_AXIS_WIDTH);
  const bandWidth = plotWidth / days.length;
  const barWidth = Math.max(1, Math.min(MAX_BAR_WIDTH, bandWidth - BAR_GAP));
  const scale = niceScale(Math.max(...days.map((d) => d.count)));

  const bars: BarLayout[] = days.map((day, i) => {
    const bandX = Y_AXIS_WIDTH + i * bandWidth;
    const barHeight = scale.max > 0 ? (day.count / scale.max) * PLOT_HEIGHT : 0;
    return {
      day,
      bandX,
      bandCenterX: bandX + bandWidth / 2,
      barX: bandX + (bandWidth - barWidth) / 2,
      barWidth,
      barY: PLOT_HEIGHT - barHeight,
      barHeight,
    };
  });

  return { bandWidth, scale, bars };
}

function ChartTooltip({ bar, containerWidth }: { bar: BarLayout; containerWidth: number }) {
  const clampedLeft = Math.min(Math.max(bar.bandCenterX, 56), containerWidth - 56);

  return (
    <div
      className="pointer-events-none absolute z-10 rounded-md border border-border bg-popover px-2.5 py-1.5 text-popover-foreground shadow-md"
      style={{ left: clampedLeft, top: bar.barY, transform: "translate(-50%, calc(-100% - 8px))" }}
    >
      <p className="text-sm font-semibold whitespace-nowrap">
        {bar.day.count.toLocaleString()} ticket{bar.day.count === 1 ? "" : "s"}
      </p>
      <p className="text-xs whitespace-nowrap text-muted-foreground">{formatFullLabel(bar.day.date)}</p>
    </div>
  );
}

function DailyCountsTable({ days }: { days: DailyCount[] }) {
  return (
    <div className="max-h-64 overflow-y-auto rounded-md border border-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card">
          <tr className="border-b border-border text-left text-muted-foreground">
            <th className="px-3 py-2 font-medium">Date</th>
            <th className="px-3 py-2 font-medium">Tickets</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date} className="border-b border-border last:border-0">
              <td className="px-3 py-1.5">{formatFullLabel(day.date)}</td>
              <td className="px-3 py-1.5 tabular-nums">{day.count.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TicketsPerDayChartInner({ days }: { days: DailyCount[] }) {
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

  const { bandWidth, scale, bars } = computeLayout(days, width);
  const height = PLOT_HEIGHT + AXIS_BAND_HEIGHT;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tickets per Day</CardTitle>
        <CardDescription>Last 30 days</CardDescription>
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
          <DailyCountsTable days={days} />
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

              {bars.map((bar, i) => (
                <g key={bar.day.date}>
                  {hoveredIndex === i && (
                    <rect x={bar.bandX} y={0} width={bandWidth} height={PLOT_HEIGHT} className="fill-foreground/5" />
                  )}
                  {bar.barHeight > 0 && (
                    <path
                      d={roundedTopBarPath(bar.barX, bar.barY, bar.barWidth, bar.barHeight, BAR_RADIUS)}
                      className="fill-primary"
                    />
                  )}
                  {i % LABEL_INTERVAL === 0 && (
                    <text
                      x={bar.bandCenterX}
                      y={PLOT_HEIGHT + 16}
                      textAnchor="middle"
                      className="fill-muted-foreground text-[10px]"
                    >
                      {formatShortLabel(bar.day.date)}
                    </text>
                  )}
                  <rect
                    x={bar.bandX}
                    y={0}
                    width={bandWidth}
                    height={PLOT_HEIGHT}
                    fill="transparent"
                    tabIndex={0}
                    role="img"
                    aria-label={`${formatFullLabel(bar.day.date)}: ${bar.day.count} ticket${bar.day.count === 1 ? "" : "s"}`}
                    onMouseEnter={() => setHoveredIndex(i)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onFocus={() => setHoveredIndex(i)}
                    onBlur={() => setHoveredIndex(null)}
                  />
                </g>
              ))}
            </svg>

            {hoveredIndex !== null && <ChartTooltip bar={bars[hoveredIndex]} containerWidth={width} />}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TicketsPerDayChart() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["tickets", "stats", "daily"],
    queryFn: async () => {
      const res = await axios.get<{ days: DailyCount[] }>("/api/tickets/stats/daily");
      return res.data.days;
    },
  });

  if (isError) {
    return <ErrorMessage icon>Failed to load daily ticket counts.</ErrorMessage>;
  }

  if (isPending) {
    return <Skeleton className="h-64 w-full" />;
  }

  return <TicketsPerDayChartInner days={data} />;
}
