import { useEffect, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { card } from "@/lib/appleLayout";
import { SidebarTrigger } from "@/components/ui/sidebar";

export type PageSkeletonVariant = "dashboard" | "analytics" | "list" | "cards" | "links" | "form" | "detail";

/**
 * Picks a skeleton shape from a loader caption, so the many existing
 * `<PremiumLoader message="Loading plans…" />` call sites get a fitting layout
 * without each being rewritten. Pass `variant` explicitly to override.
 */
export function skeletonVariantFor(message?: string): PageSkeletonVariant {
  const text = (message || "").toLowerCase();
  if (/billing profiles/.test(text)) return "list";
  if (/billing profile\b|organization\b/.test(text)) return "detail";
  if (/dashboard|core panel/.test(text)) return "dashboard";
  if (/analytic/.test(text)) return "analytics";
  if (/setting|profile|setup|onboarding/.test(text)) return "form";
  if (/plan|invoice/.test(text)) return "cards";
  return "list";
}

// When one skeleton hands over to another (auth check → data load), the second
// picks up where the first left off instead of fading in again.
let lastSkeletonSeen = 0;

const Bone = ({ className, style }: { className?: string; style?: CSSProperties }) => (
  <div className={cn("skeleton", className)} style={style} />
);

const ROW_WIDTHS = ["46%", "38%", "54%", "34%", "44%", "40%", "50%", "36%"];

function Rows({ count, avatar }: { count: number; avatar?: boolean }) {
  return (
    <div className="divide-y divide-black/[0.04]">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
          {avatar && <Bone className="h-8 w-8 shrink-0 rounded-full" />}
          <div className="min-w-0 flex-1 space-y-2">
            <Bone className="h-3 rounded-full" style={{ width: ROW_WIDTHS[i % ROW_WIDTHS.length] }} />
            <Bone className="h-2.5 w-1/4 rounded-full" />
          </div>
          <Bone className="h-3 w-14 shrink-0 rounded-full sm:w-20" />
        </div>
      ))}
    </div>
  );
}

/** A faint line where a chart will draw, so the card reads as "chart" at a glance */
function ChartGhost({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true" className={cn("w-full", className)}>
      {[20, 50, 80].map((y) => (
        <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="rgba(0,0,0,0.04)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      ))}
      <path
        d="M0 78 C 30 72, 50 54, 80 58 S 130 32, 160 42 S 210 64, 240 38 S 280 22, 300 26"
        fill="none"
        stroke="hsl(220 14% 89%)"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function TitleRow({ actions = 2 }: { actions?: number }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Bone className="h-6 w-40 rounded-lg sm:w-52" />
      <div className="flex gap-2">
        {Array.from({ length: actions }).map((_, i) => (
          <Bone key={i} className="h-7 w-16 rounded-full" />
        ))}
      </div>
    </div>
  );
}

const SectionLabel = () => <Bone className="mb-3 ml-1 h-2.5 w-20 rounded-full" />;

function StatCard({ tall }: { tall?: boolean }) {
  return (
    <div className={cn(card, "px-5 py-4")}>
      <Bone className="mb-4 h-7 w-7 rounded-[8px]" />
      <Bone className="mb-2.5 h-6 w-3/5" />
      <Bone className="h-2.5 w-2/5 rounded-full" />
      {tall && <Bone className="mt-3 h-2.5 w-1/2 rounded-full" />}
    </div>
  );
}

function Body({ variant }: { variant: PageSkeletonVariant }) {
  switch (variant) {
    case "dashboard":
      return (
        <>
          <TitleRow actions={3} />
          <div>
            <SectionLabel />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <StatCard key={i} tall />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <div className={cn(card, "p-5 lg:col-span-2")}>
              <div className="mb-6 flex items-center justify-between">
                <div className="space-y-2">
                  <Bone className="h-3.5 w-36 rounded-full" />
                  <Bone className="h-2.5 w-28 rounded-full" />
                </div>
                <Bone className="h-7 w-28 rounded-full" />
              </div>
              <ChartGhost className="h-36" />
            </div>
            <div className={cn(card, "flex flex-col p-5")}>
              <Bone className="mb-5 h-3.5 w-28 rounded-full" />
              {/* A ring, the shape of the plan donut it stands in for */}
              <div className="relative mx-auto mb-5 h-28 w-28">
                <Bone className="h-full w-full rounded-full" />
                <div className="absolute inset-4 rounded-full bg-white dark:bg-[#1c1c1e]" />
              </div>
              <div className="space-y-2.5">
                {[70, 55, 62].map((w) => (
                  <div key={w} className="flex items-center justify-between">
                    <Bone className="h-2.5 rounded-full" style={{ width: `${w}%` }} />
                    <Bone className="h-2.5 w-12 rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div>
            <SectionLabel />
            <div className={cn(card, "overflow-hidden")}>
              <Rows count={5} />
            </div>
          </div>
        </>
      );

    case "analytics":
      return (
        <>
          <div className={cn(card, "p-5 sm:p-6")}>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-3">
                <Bone className="h-3 w-32 rounded-full" />
                <Bone className="h-9 w-48 rounded-lg sm:w-60" />
                <Bone className="h-4 w-36 rounded-full" />
              </div>
              <div className="hidden gap-8 sm:flex">
                <div className="space-y-2">
                  <Bone className="ml-auto h-2.5 w-10 rounded-full" />
                  <Bone className="h-5 w-20 rounded-md" />
                </div>
                <div className="space-y-2">
                  <Bone className="ml-auto h-2.5 w-14 rounded-full" />
                  <Bone className="h-5 w-20 rounded-md" />
                </div>
              </div>
            </div>
            <ChartGhost className="mt-6 h-44 sm:h-52" />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <StatCard key={i} />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
            <div className={cn(card, "p-5 lg:col-span-3")}>
              <Bone className="mb-6 h-3.5 w-32 rounded-full" />
              <ChartGhost className="h-40" />
            </div>
            <div className={cn(card, "flex items-center gap-5 p-5 lg:col-span-2")}>
              <div className="relative h-32 w-32 shrink-0">
                <Bone className="h-full w-full rounded-full" />
                <div className="absolute inset-5 rounded-full bg-white dark:bg-[#1c1c1e]" />
              </div>
              <div className="flex-1 space-y-3">
                {[80, 62, 70].map((w) => (
                  <Bone key={w} className="h-2.5 rounded-full" style={{ width: `${w}%` }} />
                ))}
              </div>
            </div>
          </div>
        </>
      );

    case "cards":
      return (
        <>
          <TitleRow actions={1} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={cn(card, "space-y-4 p-5")}>
                <div className="flex items-center justify-between">
                  <Bone className="h-3.5 w-1/2 rounded-full" />
                  <Bone className="h-5 w-14 rounded-full" />
                </div>
                <Bone className="h-7 w-2/5" />
                <div className="space-y-2">
                  <Bone className="h-2.5 w-full rounded-full" />
                  <Bone className="h-2.5 w-4/5 rounded-full" />
                </div>
                <div className="flex gap-2 pt-1">
                  <Bone className="h-8 flex-1 rounded-full" />
                  <Bone className="h-8 w-8 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </>
      );

    case "links":
      return (
        <>
          <div>
            <SectionLabel />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={cn(card, "px-5 py-4")}>
                  <Bone className="mb-3.5 h-2.5 w-16 rounded-full" />
                  <Bone className="mb-2.5 h-6 w-3/5" />
                  <Bone className="h-2.5 w-2/5 rounded-full" />
                </div>
              ))}
            </div>
          </div>
          <div>
            <SectionLabel />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className={cn(card, "p-5")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 space-y-2">
                      <Bone className="h-3.5 w-3/5 rounded-full" />
                      <Bone className="h-2.5 w-2/5 rounded-full" />
                    </div>
                    <Bone className="h-5 w-16 rounded-full" />
                  </div>
                  <Bone className="mt-5 h-7 w-2/5" />
                  <Bone className="mt-5 h-[54px] w-full rounded-[12px]" />
                  <div className="mt-4 flex gap-2">
                    <Bone className="h-9 flex-1 rounded-full" />
                    <Bone className="h-9 w-9 rounded-full" />
                    <Bone className="h-9 w-9 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      );

    case "form":
      return (
        <div className="mx-auto w-full max-w-[760px] space-y-7">
          <Bone className="h-6 w-40 rounded-lg" />
          {[3, 2, 2].map((fields, section) => (
            <div key={section}>
              <SectionLabel />
              <div className={cn(card, "space-y-5 p-5 sm:p-6")}>
                {Array.from({ length: fields }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <Bone className="h-2.5 w-24 rounded-full" />
                    <Bone className="h-10 w-full rounded-[10px]" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      );

    case "detail":
      return (
        <>
          <div className={cn(card, "flex items-center gap-4 p-5 sm:p-6")}>
            <Bone className="h-14 w-14 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2.5">
              <Bone className="h-4 w-48 max-w-full rounded-full" />
              <Bone className="h-2.5 w-32 rounded-full" />
            </div>
            <Bone className="hidden h-8 w-24 rounded-full sm:block" />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <StatCard key={i} />
            ))}
          </div>
          <div className={cn(card, "overflow-hidden")}>
            <Rows count={6} />
          </div>
        </>
      );

    case "list":
    default:
      return (
        <>
          <TitleRow actions={1} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className={cn(card, "space-y-2.5 px-5 py-4", i === 2 && "hidden sm:block")}>
                <Bone className="h-2.5 w-16 rounded-full" />
                <Bone className="h-6 w-2/5" />
              </div>
            ))}
          </div>
          <div className={cn(card, "overflow-hidden")}>
            <div className="flex items-center gap-2 border-b border-black/[0.04] px-4 py-3 sm:px-5">
              <Bone className="h-8 flex-1 rounded-[10px] sm:max-w-xs" />
              <Bone className="h-8 w-20 rounded-full" />
            </div>
            <Rows count={7} avatar />
          </div>
        </>
      );
  }
}

interface PageSkeletonProps {
  variant?: PageSkeletonVariant;
  /** Read out to screen readers while loading */
  label?: string;
}

/**
 * Content-shaped placeholder for a page inside the signed-in layout. It draws a
 * header placeholder only when the page hasn't rendered its real header above it
 * (see `.page-skeleton-header` in index.css).
 */
export function PageSkeleton({ variant = "list", label }: PageSkeletonProps) {
  const [continued] = useState(() => performance.now() - lastSkeletonSeen < 600);

  useEffect(() => {
    lastSkeletonSeen = performance.now();
    return () => {
      lastSkeletonSeen = performance.now();
    };
  }, []);

  const caption = label?.replace(/(\.{3}|…)\s*$/, "").trim() || "Loading";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn("flex min-w-0 flex-1 flex-col", !continued && "skeleton-enter")}
    >
      <span className="sr-only">{caption}</span>
      <div className="page-skeleton-header sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b border-black/5 bg-[#f5f5f7]/90 px-4 backdrop-blur-md">
        <SidebarTrigger className="shrink-0 opacity-40 transition-opacity hover:opacity-70" />
        <Bone className="h-3.5 w-32 rounded-full" />
      </div>
      <div className="flex-1 bg-[#f5f5f7] dark:bg-black" aria-hidden="true">
        <div className="mx-auto max-w-[1100px] space-y-7 px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
          <Body variant={variant} />
        </div>
      </div>
    </div>
  );
}
