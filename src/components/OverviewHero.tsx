import { useState } from "react";
import { Download, Eye, EyeOff, Loader2, Megaphone, PlayCircle } from "lucide-react";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { formatNaira } from "@/components/charts/chartKit";
import { cn } from "@/lib/utils";

interface OverviewHeroProps {
  orgName?: string;
  revenue: number;
  hideValues: boolean;
  onToggleHide: () => void;
  onExport: () => void;
  exporting: boolean;
  onTour: () => void;
  onWhatsNew: () => void;
}

const glassButton =
  "flex h-8 items-center gap-1.5 rounded-full bg-white/[0.08] px-2.5 sm:px-3 text-[12px] font-medium text-white/75 ring-1 ring-inset ring-white/10 backdrop-blur-md transition-[background-color,color,transform] duration-200 ease-apple hover:bg-white/[0.14] hover:text-white active:scale-95 disabled:opacity-50";

function greetingFor(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * The overview's signature card: the organisation and its headline figure on the
 * brand's deep teal, with the Recurra loop from the logo drawn in fine line.
 * The one branded surface on the page, so everything below can stay quiet.
 */
export function OverviewHero({
  orgName,
  revenue,
  hideValues,
  onToggleHide,
  onExport,
  exporting,
  onTour,
  onWhatsNew,
}: OverviewHeroProps) {
  const [now] = useState(() => new Date());
  const today = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <section data-tour="overview-hero" className="overview-hero relative isolate overflow-hidden rounded-[22px] text-white" aria-label="Overview">
      <RecurraLoop className="pointer-events-none absolute -right-[84px] -top-[76px] h-[280px] w-[280px] opacity-80 sm:-right-[90px] sm:-top-[60px] sm:h-[460px] sm:w-[460px] sm:opacity-100" />

      <div className="relative flex flex-col gap-10 px-5 pb-5 pt-5 sm:gap-12 sm:px-7 sm:pb-6 sm:pt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-white/55 sm:text-[13px]">
              {greetingFor(now)}
              <span className="hidden sm:inline"> · {today}</span>
            </p>
            <h1 className="mt-1 truncate text-[22px] font-semibold tracking-[-0.025em] sm:text-[28px]">{orgName}</h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button type="button" className={glassButton} onClick={onTour} aria-label="Tour">
              <PlayCircle className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Tour</span>
            </button>
            <button type="button" className={glassButton} onClick={onWhatsNew} aria-label="What's new">
              <Megaphone className="h-3.5 w-3.5" /> <span className="hidden sm:inline">What's New</span>
            </button>
            <button
              type="button"
              onClick={onToggleHide}
              aria-pressed={hideValues}
              className="flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-[hsl(180_60%_14%)] shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-[opacity,transform] duration-150 ease-apple hover:opacity-90 active:scale-95"
            >
              {hideValues ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {hideValues ? "Show" : "Hide"}
            </button>
          </div>
        </div>

        <div className="min-w-0">
          <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/50">
            Total revenue
            <span className="flex items-center gap-1.5 text-[11px] font-medium normal-case tracking-normal text-white/60">
              <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F6A04D] opacity-70 motion-reduce:hidden" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#F6A04D]" />
              </span>
              Live
            </span>
          </p>
          <div className="mt-2.5 flex items-center gap-3 sm:gap-4">
            <p
              className="min-w-0 truncate text-[34px] font-semibold leading-none tracking-[-0.035em] tabular-nums sm:text-[44px]"
              title={hideValues ? undefined : formatNaira(revenue)}
            >
              {hideValues ? "₦•••" : <AnimatedNumber value={revenue} format={formatNaira} />}
            </p>
            <button
              type="button"
              onClick={onExport}
              disabled={exporting}
              className={cn(glassButton, "shrink-0")}
              aria-label="Export revenue report"
              title="Export revenue report"
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Export</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The circular arrow from the Recurra mark, as fine line art: two faint orbits,
 * the loop itself (drawn in once), its arrowhead and the orange spark from the logo.
 * Uses the logo's own geometry (centred at 100,100 in a 200 box).
 */
export function RecurraLoop({ className }: { className?: string }) {
  return (
    <svg viewBox="-20 -20 240 240" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="overview-loop-stroke" x1="150" y1="100" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="hsl(180 97% 62%)" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.28" />
        </linearGradient>
      </defs>
      <circle className="overview-hero-orbit" cx="100" cy="100" r="112" stroke="#fff" strokeOpacity="0.05" vectorEffect="non-scaling-stroke" />
      <circle className="overview-hero-orbit" cx="100" cy="100" r="82" stroke="#fff" strokeOpacity="0.07" vectorEffect="non-scaling-stroke" />
      <path
        className="overview-hero-loop"
        pathLength={1}
        d="M150 100C150 127.614 127.614 150 100 150C72.3858 150 50 127.614 50 100C50 72.3858 72.3858 50 100 50C110 50 119.5 53 127.5 58"
        stroke="url(#overview-loop-stroke)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        className="overview-hero-loop-tip hidden sm:block"
        d="M145 105L150 100L155 105"
        stroke="hsl(180 97% 62%)"
        strokeOpacity="0.95"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle className="overview-hero-loop-tip hidden sm:block" cx="127.5" cy="58" r="2.4" fill="#F6A04D" />
    </svg>
  );
}
