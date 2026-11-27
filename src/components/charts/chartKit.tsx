import type { ReactNode } from "react";
import { Sector } from "recharts";
import { BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { APPLE_FONT } from "@/lib/appleLayout";
import { prefersReducedMotion, useReducedMotion } from "@/lib/motion";

/**
 * Chart kit: the one look and motion every Recharts chart in the app shares.
 *
 * Marks: 2px lines, a ~10% area wash, bars no wider than 24px with 4px rounded
 * tops, hover dots with a 2px surface ring, solid hairline gridlines.
 * Text always uses text inks; series colour only ever appears on marks.
 */

/**
 * Categorical slots in fixed order: brand teal, then hues validated for colour-blind
 * separation from it and each other. Assign by entity (plan, series), never by rank,
 * so a series keeps its colour when the data is re-sorted or filtered.
 * Mirrors --chart-1…5 in index.css.
 */
export const CHART_PALETTE = [
  "#02a0a0", // teal (brand)
  "#257de0", // blue
  "#f47230", // orange
  "#6a4ce2", // violet
  "#f2a600", // amber
  "#ee7fac", // pink
  "#008a17", // green
  "#ec4647", // red
] as const;

/** Neutral for an "Other" slice that folds the long tail */
export const CHART_OTHER = "#b4b4bb";

export const CHART_PRIMARY = CHART_PALETTE[0];

export const chartColor = (index: number) => CHART_PALETTE[index % CHART_PALETTE.length];

export const chartAxisTick = {
  fontSize: 11,
  fill: "rgba(0,0,0,0.42)",
  fontFamily: APPLE_FONT,
} as const;

export const chartAxisProps = {
  axisLine: false,
  tickLine: false,
  tick: chartAxisTick,
} as const;

export const chartGridProps = {
  stroke: "rgba(0,0,0,0.06)",
  vertical: false,
} as const;

/** Vertical crosshair for line and area charts */
export const chartCursorLine = { stroke: "rgba(0,0,0,0.14)", strokeWidth: 1 } as const;

/** Soft column highlight for bar charts */
export const chartCursorBar = { fill: "rgba(0,0,0,0.035)" } as const;

/** Tooltip follows the pointer with a short ease instead of snapping */
export const chartTooltipMotion = {
  animationDuration: 200,
  animationEasing: "ease-out",
  wrapperStyle: { outline: "none", zIndex: 20 },
} as const;

/** Hover marker: a filled dot with a white ring, so it reads over the line and the wash */
export const chartActiveDot = (color: string) => ({ r: 5, fill: color, stroke: "#fff", strokeWidth: 2 });

const entryMotion = (reduced: boolean, delay: number) =>
  ({
    isAnimationActive: !reduced,
    animationBegin: delay,
    animationDuration: 900,
    animationEasing: "ease-out",
  }) as const;

/** Entry animation for marks: a calm draw-in, skipped when the OS asks for less motion */
export function useChartMotion(delay = 0) {
  return entryMotion(useReducedMotion(), delay);
}

/** Same as useChartMotion, for spots where a hook can't be called (reads the setting once) */
export const chartEntryMotion = (delay = 0) => entryMotion(prefersReducedMotion(), delay);

// ── Formatting ────────────────────────────────────────────────────────────

const compactFormatter = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export const formatNaira = (value: number) => `₦${Math.round(value).toLocaleString()}`;

/** In full under 10,000 (₦8,450); compact above (₦12.4K, ₦3.1M) */
export const formatNairaCompact = (value: number) =>
  Math.abs(value) < 10_000 ? formatNaira(value) : `₦${compactFormatter.format(value)}`;

/**
 * Y-axis ticks in one style per axis: full figures when the axis tops out under
 * 10,000, compact when it reaches past it.
 */
export const nairaAxisFormatter = (axisMax: number) => (value: number) =>
  axisMax >= 10_000 ? `₦${compactFormatter.format(value)}` : formatNaira(value);

// ── Pieces ────────────────────────────────────────────────────────────────

/** Vertical wash under an area line: the series hue fading to nothing */
export function AreaGradient({ id, color }: { id: string; color: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={color} stopOpacity={0.18} />
      <stop offset="100%" stopColor={color} stopOpacity={0} />
    </linearGradient>
  );
}

type TooltipEntry = {
  name?: string | number;
  value?: number | string;
  color?: string;
  payload?: { fill?: string; color?: string };
};

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  valueFormatter?: (value: number) => string;
  labelFormatter?: (label: string | number) => ReactNode;
  /** Show each series' name beside its value (on by default when there are several) */
  showSeriesName?: boolean;
}

/**
 * A frosted tooltip in the style of macOS popovers. Pass as `content={<ChartTooltip … />}`;
 * Recharts fills in active / payload / label.
 */
export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter = (v) => v.toLocaleString(),
  labelFormatter,
  showSeriesName,
}: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const named = showSeriesName ?? payload.length > 1;

  return (
    <div
      className="min-w-[128px] rounded-[12px] bg-white/[0.86] px-3 py-2.5 shadow-[0_10px_32px_-6px_rgba(0,0,0,0.16),0_0_0_0.5px_rgba(0,0,0,0.08)] backdrop-blur-xl backdrop-saturate-[1.8]"
      style={{ fontFamily: APPLE_FONT }}
    >
      {label !== undefined && label !== "" && (
        <p className="mb-1 text-[11px] font-medium text-black/45">{labelFormatter ? labelFormatter(label) : label}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry, index) => {
          const swatch = entry.color || entry.payload?.fill || entry.payload?.color;
          return (
            <div key={index} className="flex items-center justify-between gap-4">
              <span className="flex min-w-0 items-center gap-1.5">
                {swatch && <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: swatch }} />}
                {named && <span className="truncate text-[11px] text-black/55">{entry.name}</span>}
              </span>
              <span className="text-[13px] font-semibold tracking-[-0.01em] text-black tabular-nums">
                {valueFormatter(Number(entry.value) || 0)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Donut slice under the pointer: grows outward a few pixels */
export function DonutActiveShape(props: {
  cx?: number;
  cy?: number;
  innerRadius?: number;
  outerRadius?: number;
  startAngle?: number;
  endAngle?: number;
  fill?: string;
  cornerRadius?: number;
}) {
  const { cx, cy, innerRadius = 0, outerRadius = 0, startAngle, endAngle, fill, cornerRadius } = props;
  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius}
      outerRadius={outerRadius + 4}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
      cornerRadius={cornerRadius}
    />
  );
}

/**
 * Keeps the first `limit` entries and folds the rest into one neutral "Other"
 * entry, so a long tail never needs a generated colour.
 */
export function foldIntoOther<T extends { name: string; value: number; color: string }>(items: T[], limit: number) {
  if (items.length <= limit + 1) return items;
  const kept = items.slice(0, limit);
  const rest = items.slice(limit);
  return [
    ...kept,
    {
      name: `${rest.length} more`,
      value: rest.reduce((sum, item) => sum + item.value, 0),
      color: CHART_OTHER,
    } as T,
  ];
}

/** Quiet empty state sized to the chart it replaces */
export function ChartEmpty({ message, className }: { message: string; className?: string }) {
  return (
    <div className={cn("flex h-full flex-col items-center justify-center gap-2 text-center", className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/[0.04]">
        <BarChart3 className="h-4 w-4 text-black/25" />
      </span>
      <p className="text-[12px] text-black/35">{message}</p>
    </div>
  );
}
