import { forwardRef, useRef, type ReactNode } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Search, X, type LucideIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { APPLE_FONT, card } from "@/lib/appleLayout";
import { SidebarTrigger } from "@/components/ui/sidebar";

/**
 * The page kit: the pieces every dashboard and core-panel page is built from, so
 * they share one rhythm (type scale, spacing, controls, status colours, motion).
 *
 * Status colour is reserved for state and always comes with a label: green for
 * done, amber for waiting, red for failed or blocked, brand teal for "in hand".
 */

type Icon = LucideIcon;

// ── Buttons ───────────────────────────────────────────────────────────────

const buttonBase =
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium outline-none transition-[background-color,color,opacity,box-shadow,transform] duration-150 ease-apple active:scale-95 focus-visible:ring-2 focus-visible:ring-accent/40 disabled:pointer-events-none disabled:opacity-40";

/** Header-sized (32px) buttons */
export const headerButton = cn(buttonBase, "h-8 text-[12px]");
export const headerIconButton = cn(
  headerButton,
  "w-8 text-black/50 hover:bg-black/[0.06] hover:text-black/80 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white/80",
);
export const headerSecondaryButton = cn(
  headerButton,
  "px-3 bg-white text-black shadow-[0_1px_2px_rgba(0,0,0,0.05),0_0_0_0.5px_rgba(0,0,0,0.08)] hover:bg-white/70 sm:px-3.5 dark:bg-white/10 dark:text-white dark:shadow-none dark:hover:bg-white/15",
);
export const headerPrimaryButton = cn(
  headerButton,
  "px-3 bg-black text-white hover:bg-black/80 sm:px-3.5 dark:bg-white dark:text-black dark:hover:bg-white/85",
);

/** Row-sized (30px) action buttons, for actions inside lists */
const rowButton = cn(buttonBase, "h-[30px] px-3 text-[12px]");
export const rowPrimaryButton = cn(rowButton, "bg-black text-white hover:bg-black/80 dark:bg-white dark:text-black dark:hover:bg-white/85");
export const rowSecondaryButton = cn(
  rowButton,
  "bg-black/[0.05] text-black/75 hover:bg-black/[0.09] hover:text-black dark:bg-white/[0.08] dark:text-white/80 dark:hover:bg-white/[0.12]",
);
export const rowPositiveButton = cn(rowButton, "bg-accent text-white hover:bg-accent/90");
export const rowDestructiveButton = cn(
  rowButton,
  "bg-red-500/[0.08] text-red-600 hover:bg-red-500/[0.14] dark:bg-red-500/15 dark:text-red-400 dark:hover:bg-red-500/25",
);

// ── Page frame ────────────────────────────────────────────────────────────

interface PageHeaderProps {
  title: ReactNode;
  /** Shows a back chevron before the title */
  backTo?: string;
  actions?: ReactNode;
}

/** The sticky, frosted bar at the top of a dashboard page */
export function PageHeader({ title, backTo, actions }: PageHeaderProps) {
  const navigate = useNavigate();
  return (
    <header
      className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-black/5 bg-[#f5f5f7]/80 px-3 backdrop-blur-xl backdrop-saturate-150 sm:gap-3 sm:px-4 dark:border-white/5 dark:bg-black/80"
      style={{ fontFamily: APPLE_FONT }}
    >
      <SidebarTrigger className="shrink-0 opacity-50 transition-opacity hover:opacity-100" />
      {backTo && (
        <button type="button" onClick={() => navigate(backTo)} className={cn(headerIconButton, "-mx-1")} aria-label="Back">
          <ArrowLeft className="h-4 w-4" />
        </button>
      )}
      <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em] text-black dark:text-white">{title}</h1>
      {actions && <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">{actions}</div>}
    </header>
  );
}

/** Scrolling content area under a PageHeader */
export function PageBody({ children, narrow, className }: { children: ReactNode; narrow?: boolean; className?: string }) {
  return (
    <main className="flex-1 overflow-auto bg-[#f5f5f7] dark:bg-black" style={{ fontFamily: APPLE_FONT }}>
      <div
        className={cn(
          "content-reveal mx-auto space-y-6 px-4 pb-16 pt-5 sm:space-y-7 sm:px-6 sm:pt-8",
          narrow ? "max-w-[720px]" : "max-w-[1100px]",
          className,
        )}
      >
        {children}
      </div>
    </main>
  );
}

interface LargeTitleProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** A small line above the title, e.g. the section it belongs to */
  eyebrow?: ReactNode;
  backTo?: string;
}

/**
 * An iOS-style large title at the top of a page's content. The core-panel header
 * watches it (via data-page-title) and only shows its own small title once this
 * has scrolled away, so the title never appears twice.
 */
export function LargeTitle({ title, description, actions, eyebrow, backTo }: LargeTitleProps) {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {backTo && (
          <button
            type="button"
            onClick={() => navigate(backTo)}
            className="-ml-1 mb-2 inline-flex items-center gap-0.5 rounded-full py-0.5 pl-0.5 pr-2 text-[13px] font-medium text-accent transition-opacity hover:opacity-70"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
        )}
        {eyebrow && <p className="mb-1 text-[12px] font-medium text-black/40 dark:text-white/40">{eyebrow}</p>}
        <h1 data-page-title className="truncate text-[26px] font-semibold leading-tight tracking-[-0.025em] text-black sm:text-[30px] dark:text-white">
          {title}
        </h1>
        {description && <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-black/45 dark:text-white/45">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Core-panel page: the grey canvas and content column, with a large title */
export function AdminPage({ children, narrow, ...title }: LargeTitleProps & { children: ReactNode; narrow?: boolean }) {
  return (
    <div className="min-h-full bg-[#f5f5f7] dark:bg-black" style={{ fontFamily: APPLE_FONT }}>
      <div
        className={cn(
          "content-reveal mx-auto space-y-6 px-4 pb-16 pt-5 sm:space-y-7 sm:px-6 sm:pt-8",
          narrow ? "max-w-[760px]" : "max-w-[1100px]",
        )}
      >
        <LargeTitle {...title} />
        {children}
      </div>
    </div>
  );
}

/** Small uppercase label above a group of cards */
export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-[20px] items-center justify-between gap-3 px-1">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/40 dark:text-white/35">{children}</h2>
      {action}
    </div>
  );
}

// ── Cards ─────────────────────────────────────────────────────────────────

interface PanelProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Draws a hairline between the header and the body (for lists) */
  divided?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/** A white card, optionally with a title row */
export function Panel({ title, subtitle, actions, divided, className, bodyClassName, children }: PanelProps) {
  const hasHeader = title || actions;
  return (
    <section className={cn(card, "min-w-0 overflow-hidden", className)}>
      {hasHeader && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-4 sm:px-5",
            divided ? "border-b border-black/[0.05] pb-3 dark:border-white/[0.06]" : "pb-1",
          )}
        >
          <div className="min-w-0">
            {title && <h3 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-black dark:text-white">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-[12px] text-black/40 dark:text-white/40">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export type Tone = "neutral" | "accent" | "positive" | "warning" | "critical" | "info";

const toneText: Record<Tone, string> = {
  neutral: "text-black dark:text-white",
  accent: "text-accent",
  positive: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  critical: "text-red-600 dark:text-red-400",
  info: "text-blue-600 dark:text-blue-400",
};

const toneTile: Record<Tone, string> = {
  neutral: "bg-black/[0.05] text-black/50 dark:bg-white/[0.08] dark:text-white/55",
  accent: "bg-accent/10 text-accent",
  positive: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  warning: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  critical: "bg-red-500/10 text-red-600 dark:text-red-400",
  info: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
};

interface StatTileProps {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  icon?: Icon;
  /** Colours the icon tile and, for warning/critical, the value */
  tone?: Tone;
  onClick?: () => void;
  className?: string;
  /** Extra content in the top-right corner (an info popover, a live dot) */
  corner?: ReactNode;
}

/** One figure with its label: the building block of every KPI row */
export function StatTile({ label, value, detail, icon: IconComp, tone = "neutral", onClick, className, corner }: StatTileProps) {
  const Comp = onClick ? "button" : "div";
  const emphasise = tone === "critical" || tone === "warning";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        card,
        "group relative flex min-w-0 flex-col px-4 py-4 text-left sm:px-5",
        onClick &&
          "cursor-pointer outline-none transition-[box-shadow,transform] duration-200 ease-apple hover:shadow-[0_4px_16px_rgba(0,0,0,0.08),0_0_0_0.5px_rgba(0,0,0,0.06)] active:scale-[0.985] focus-visible:ring-2 focus-visible:ring-accent/40",
        className,
      )}
    >
      {(IconComp || corner) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {IconComp ? (
            <span className={cn("flex h-7 w-7 items-center justify-center rounded-[8px]", toneTile[tone])}>
              <IconComp className="h-3.5 w-3.5" strokeWidth={2.2} />
            </span>
          ) : (
            <span />
          )}
          {corner}
          {onClick && !corner && (
            <ChevronRight className="h-3.5 w-3.5 text-black/20 transition-[color,transform] duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-black/45 dark:text-white/25" />
          )}
        </div>
      )}
      <p
        className={cn(
          "truncate text-[22px] font-semibold leading-none tracking-[-0.02em] tabular-nums sm:text-[24px]",
          emphasise ? toneText[tone] : "text-black dark:text-white",
        )}
      >
        {value}
      </p>
      <p className="mt-2 truncate text-[12px] font-medium text-black/50 dark:text-white/45">{label}</p>
      {detail && <p className="mt-0.5 truncate text-[11px] text-black/35 tabular-nums dark:text-white/35">{detail}</p>}
    </Comp>
  );
}

// ── Status ────────────────────────────────────────────────────────────────

const pillTone: Record<Tone, { pill: string; dot: string }> = {
  neutral: { pill: "bg-black/[0.05] text-black/55 dark:bg-white/[0.08] dark:text-white/55", dot: "bg-black/30 dark:bg-white/35" },
  accent: { pill: "bg-accent/10 text-accent", dot: "bg-accent" },
  positive: { pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400", dot: "bg-emerald-500" },
  warning: { pill: "bg-amber-500/[0.12] text-amber-700 dark:text-amber-400", dot: "bg-amber-500" },
  critical: { pill: "bg-red-500/10 text-red-600 dark:text-red-400", dot: "bg-red-500" },
  info: { pill: "bg-blue-500/10 text-blue-700 dark:text-blue-400", dot: "bg-blue-500" },
};

/** A coloured pill with a dot: state is never colour alone, it always has a word */
export function StatusPill({ tone = "neutral", children, className, pulse }: { tone?: Tone; children: ReactNode; className?: string; pulse?: boolean }) {
  const t = pillTone[tone];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium", t.pill, className)}>
      <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
        {pulse && <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:hidden", t.dot)} />}
        <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", t.dot)} />
      </span>
      {children}
    </span>
  );
}

/** Maps the status words used across the platform to a tone */
export function toneForStatus(status: string | null | undefined): Tone {
  switch ((status || "").toLowerCase()) {
    case "success":
    case "successful":
    case "completed":
    case "approved":
    case "active":
    case "verified":
    case "paid":
    case "sent":
    case "delivered":
    case "processed":
    case "resolved":
      return "positive";
    case "pending":
    case "processing":
    case "in_review":
    case "under_review":
    case "awaiting":
    case "queued":
    case "expiring":
      return "warning";
    case "failed":
    case "rejected":
    case "declined":
    case "suspended":
    case "expired":
    case "revoked":
    case "bounced":
    case "error":
      return "critical";
    case "abandoned":
    case "cancelled":
    case "inactive":
      return "neutral";
    default:
      return "neutral";
  }
}

export const titleCase = (value: string) =>
  value.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// ── Lists ─────────────────────────────────────────────────────────────────

/** Two-letter initials in a soft circle */
export function Initials({ name, className }: { name?: string | null; className?: string }) {
  const letters = (name || "")
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-black/[0.05] to-black/[0.08] text-[12px] font-semibold text-black/55 dark:from-white/[0.08] dark:to-white/[0.12] dark:text-white/60",
        className,
      )}
    >
      {letters || "?"}
    </span>
  );
}

/** Column header row for desktop tables */
export const tableHeadCell = "px-4 py-2.5 text-left text-[11px] font-medium text-black/40 first:pl-5 last:pr-5 dark:text-white/40";
export const tableCell = "px-4 py-3 align-middle first:pl-5 last:pr-5";
export const tableRow = "transition-colors duration-150 hover:bg-black/[0.018] dark:hover:bg-white/[0.025]";

/** Hairline-separated list rows inside a Panel */
export const listDivider = "divide-y divide-black/[0.05] dark:divide-white/[0.06]";

interface EmptyStateProps {
  icon: Icon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  tone?: Tone;
  className?: string;
}

export function EmptyState({ icon: IconComp, title, description, action, tone = "neutral", className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center sm:py-16", className)}>
      <span className={cn("mb-4 flex h-12 w-12 items-center justify-center rounded-[14px]", toneTile[tone])}>
        <IconComp className="h-[22px] w-[22px]" strokeWidth={1.8} />
      </span>
      <p className="text-[15px] font-semibold tracking-[-0.01em] text-black dark:text-white">{title}</p>
      {description && <p className="mt-1 max-w-[320px] text-[13px] leading-relaxed text-black/45 dark:text-white/45">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ── Controls ──────────────────────────────────────────────────────────────

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}

/** An iOS-style search field: grey well, magnifier, clear button once there is text */
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { value, onChange, placeholder = "Search", className, autoFocus },
  ref,
) {
  const localRef = useRef<HTMLInputElement | null>(null);
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-[15px] w-[15px] -translate-y-1/2 text-black/35 dark:text-white/35" />
      <input
        ref={(node) => {
          localRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.preventDefault();
            onChange("");
          }
        }}
        placeholder={placeholder}
        className="h-9 w-full rounded-[10px] bg-black/[0.05] pl-9 pr-8 text-base text-black outline-none transition-[background-color,box-shadow] duration-150 ease-apple placeholder:text-black/35 focus:bg-white focus:shadow-[0_0_0_3px_hsl(var(--accent)/0.15),0_0_0_1px_hsl(var(--accent)/0.4)] sm:text-[13px] dark:bg-white/[0.08] dark:text-white dark:placeholder:text-white/35 dark:focus:bg-white/[0.1] [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="button"
        tabIndex={value ? 0 : -1}
        aria-label="Clear search"
        onClick={() => {
          onChange("");
          localRef.current?.focus();
        }}
        className={cn(
          "absolute right-2 top-1/2 flex h-[18px] w-[18px] -translate-y-1/2 items-center justify-center rounded-full bg-black/25 text-white transition-[opacity,transform] duration-150 ease-apple hover:bg-black/40 dark:bg-white/30 dark:text-black",
          value ? "scale-100 opacity-100" : "pointer-events-none scale-75 opacity-0",
        )}
      >
        <X className="h-2.5 w-2.5" strokeWidth={3} />
      </button>
    </div>
  );
});

interface PagerProps {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  total: number;
  pageSize: number;
}

/** "21–40 of 132" with previous / next */
export function Pager({ page, pageCount, onPage, total, pageSize }: PagerProps) {
  if (pageCount <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const arrow =
    "flex h-8 w-8 items-center justify-center rounded-full text-black/60 transition-[background-color,transform] duration-150 ease-apple hover:bg-black/[0.06] active:scale-90 disabled:pointer-events-none disabled:opacity-30 dark:text-white/60 dark:hover:bg-white/10";
  return (
    <div className="flex items-center justify-between gap-3 border-t border-black/[0.05] px-4 py-2.5 sm:px-5 dark:border-white/[0.06]">
      <p className="text-[12px] text-black/45 tabular-nums dark:text-white/40">
        {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()}
      </p>
      <div className="flex items-center gap-1">
        <button type="button" className={arrow} onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-[44px] text-center text-[12px] font-medium text-black/60 tabular-nums dark:text-white/60">
          {page} / {pageCount}
        </span>
        <button type="button" className={arrow} onClick={() => onPage(page + 1)} disabled={page >= pageCount} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** A segmented control that scrolls sideways on narrow screens instead of wrapping */
export function ScrollRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("-mx-4 overflow-x-auto px-4 scrollbar-hide sm:mx-0 sm:overflow-visible sm:px-0", className)}>{children}</div>;
}

// ── Formatting ────────────────────────────────────────────────────────────

export const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const formatDateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

/** "Just now", "5 min ago", "3 h ago", "Yesterday", then a date */
export function formatRelative(iso?: string | null) {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 0) return formatDate(iso);
  if (seconds < 60) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return formatDate(iso);
}

export const naira = (value?: number | null) => `₦${Math.round(value || 0).toLocaleString()}`;

export type { Icon as KitIcon };
