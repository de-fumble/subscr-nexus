import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ChevronDown, Clock, Download, FileText, Loader2, Pause, Play, RefreshCw, SearchX, Trash2 } from "lucide-react";
import { PremiumSpinner } from "@/components/PremiumLoader";
import {
  EmptyState,
  Pager,
  Panel,
  SearchField,
  StatusPill,
  formatDateTime,
  headerIconButton,
  headerSecondaryButton,
  headerPrimaryButton,
  listDivider,
  titleCase,
  type Tone,
} from "@/components/pageKit";
import { primaryActionClass, secondaryActionClass, sheetDescriptionClass, sheetTitleClass } from "@/components/payments/paymentKit";
import { APPLE_FONT } from "@/lib/appleLayout";
import { cn } from "@/lib/utils";

const RETENTION_MS = 72 * 60 * 60 * 1000; // 72 hours in ms
const PAUSE_KEY = (orgId?: string) => `log_retention_paused_${orgId ?? "superadmin"}`;
const CYCLE_START_KEY = (orgId?: string) => `log_cycle_start_${orgId ?? "superadmin"}`;
const PAGE_SIZE = 25;

interface AuditLog {
  id: string;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: unknown;
  module: string | null;
  ip_address: string | null;
  created_at: string;
}

interface AuditLogViewerProps {
  orgId?: string;
  isSuperadmin?: boolean;
  isPremium?: boolean;
  /** When true, shows the global pause/resume control (SuperAdmin only) */
  showRetentionControls?: boolean;
}

const ACTION_TONES: [string, Tone][] = [
  ["delete", "critical"],
  ["reject", "critical"],
  ["suspend", "warning"],
  ["create", "positive"],
  ["restore", "positive"],
  ["approve", "accent"],
  ["update", "info"],
  ["login", "neutral"],
];

const MODULE_OPTIONS = [
  { value: "all", label: "All modules" },
  { value: "subscribers", label: "Subscribers" },
  { value: "plans", label: "Plans" },
  { value: "staff", label: "Staff" },
  { value: "payments", label: "Payments" },
  { value: "settings", label: "Settings" },
  { value: "payout", label: "Payouts" },
  { value: "organization", label: "Organization" },
];

const EMPTY_FILTERS = { search: "", module: "all", dateFrom: "", dateTo: "" };

const fieldClass =
  "h-9 w-full rounded-[10px] bg-black/[0.05] px-3 text-base text-black outline-none transition-[background-color,box-shadow] duration-150 ease-apple focus:bg-white focus:shadow-[0_0_0_3px_hsl(var(--accent)/0.15),0_0_0_1px_hsl(var(--accent)/0.4)] sm:text-[13px] dark:bg-white/[0.08] dark:text-white";

function formatCountdown(ms: number) {
  if (ms <= 0) return "00:00:00";
  const totalSecs = Math.floor(ms / 1000);
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

const toneForAction = (action: string): Tone => ACTION_TONES.find(([key]) => action.toLowerCase().includes(key))?.[1] ?? "neutral";
const humanise = (value: string) => titleCase(value.replace(/_/g, " "));
const roleOf = (details: unknown) =>
  details && typeof details === "object" && "role" in details ? String((details as Record<string, unknown>).role) : null;

/** One readable line from a log's details, e.g. "plan: Gold · amount: 5000" */
function summarise(details: unknown) {
  if (details == null) return "";
  if (typeof details !== "object") return String(details);
  return Object.entries(details as Record<string, unknown>)
    .filter(([key, value]) => key !== "role" && value != null && value !== "")
    .map(([key, value]) => `${key.replace(/_/g, " ")}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" · ");
}

export function AuditLogViewer({ orgId, isSuperadmin = false, isPremium = false, showRetentionControls = false }: AuditLogViewerProps) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  // --- Retention timer state ---
  const [paused, setPaused] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PAUSE_KEY(orgId)) === "true";
    } catch {
      return false;
    }
  });
  const [cycleStart, setCycleStart] = useState<number>(() => {
    try {
      const stored = localStorage.getItem(CYCLE_START_KEY(orgId));
      return stored ? Number(stored) : Date.now();
    } catch {
      return Date.now();
    }
  });
  const [msLeft, setMsLeft] = useState<number>(RETENTION_MS);
  const [showExpiredDialog, setShowExpiredDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Persist cycle start on first mount if none stored
  useEffect(() => {
    try {
      if (!localStorage.getItem(CYCLE_START_KEY(orgId))) {
        const now = Date.now();
        localStorage.setItem(CYCLE_START_KEY(orgId), String(now));
        setCycleStart(now);
      }
    } catch {
      /* storage unavailable */
    }
  }, [orgId]);

  // Tick the countdown
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    setMsLeft(Math.max(0, RETENTION_MS - (Date.now() - cycleStart)));
    if (paused) return;

    timerRef.current = setInterval(() => {
      const remaining = RETENTION_MS - (Date.now() - cycleStart);
      if (remaining <= 0) {
        setMsLeft(0);
        if (timerRef.current) clearInterval(timerRef.current);
        setShowExpiredDialog(true);
      } else {
        setMsLeft(remaining);
      }
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [paused, cycleStart]);

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    try {
      localStorage.setItem(PAUSE_KEY(orgId), String(next));
    } catch {
      /* storage unavailable */
    }
    toast.info(next ? "Log retention paused" : "Log retention resumed");
  };

  const fetchLogs = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        let query = supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200);
        if (orgId) query = query.eq("entity_id", orgId);

        const { data, error } = await query;
        if (error) throw error;
        setLogs(data || []);
      } catch (error) {
        console.error("Error fetching logs:", error);
        toast.error("Failed to load audit logs");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orgId],
  );

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // --- Download logs as plain text ---
  const handleDownload = () => {
    const lines = logs.map(
      (log) =>
        `[${new Date(log.created_at).toLocaleString()}] ${log.action.toUpperCase()} | ${log.entity_type} | Module: ${log.module ?? "-"} | Details: ${JSON.stringify(log.details)}`,
    );
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString().split("T")[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- Delete all logs for this org (or all if superadmin) ---
  const handleDeleteAndReset = async () => {
    setDeleting(true);
    try {
      const base = supabase.from("audit_logs").delete();
      // Superadmin clears everything; Supabase needs a filter, so match every id
      const { error } = await (orgId ? base.eq("entity_id", orgId) : base.neq("id", "00000000-0000-0000-0000-000000000000"));
      if (error) throw error;

      const now = Date.now();
      try {
        localStorage.setItem(CYCLE_START_KEY(orgId), String(now));
      } catch {
        /* storage unavailable */
      }
      setCycleStart(now);
      setMsLeft(RETENTION_MS);
      setShowExpiredDialog(false);
      setLogs([]);
      toast.success("Logs deleted. A new 72-hour cycle has started.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete logs");
    } finally {
      setDeleting(false);
    }
  };

  const filteredLogs = useMemo(
    () =>
      logs.filter((log) => {
        if (filters.search) {
          const q = filters.search.toLowerCase();
          if (!log.action.toLowerCase().includes(q) && !log.entity_type.toLowerCase().includes(q) && !JSON.stringify(log.details).toLowerCase().includes(q)) return false;
        }
        if (filters.module !== "all" && log.module !== filters.module) return false;
        if (filters.dateFrom && new Date(log.created_at) < new Date(filters.dateFrom)) return false;
        if (filters.dateTo && new Date(log.created_at) > new Date(filters.dateTo + "T23:59:59")) return false;
        return true;
      }),
    [logs, filters],
  );

  useEffect(() => setPage(1), [filters]);

  const filtering = !!(filters.search || filters.module !== "all" || filters.dateFrom || filters.dateTo);
  const progressPct = Math.max(0, Math.min(100, (msLeft / RETENTION_MS) * 100));
  const urgent = msLeft < 3 * 60 * 60 * 1000 && !paused; // under 3 hours
  const rows = filteredLogs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4" style={{ fontFamily: APPLE_FONT }}>
      {!isSuperadmin && orgId && !isPremium && (
        <div className="flex items-start gap-3 rounded-[14px] bg-amber-500/[0.08] px-4 py-3 dark:bg-amber-500/10">
          <p className="text-[13px] leading-relaxed text-amber-900/80 dark:text-amber-200/80">
            <span className="font-semibold text-amber-900 dark:text-amber-200">Logs are kept for 72 hours on your plan.</span> Upgrade to Premium to keep them for good.
          </p>
        </div>
      )}

      {/* Retention cycle */}
      <Panel bodyClassName="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                urgent ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-black/[0.05] text-black/50 dark:bg-white/[0.08] dark:text-white/50",
              )}
            >
              <Clock className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[12px] text-black/45 dark:text-white/40">{paused ? "Retention paused" : "Logs clear in"}</p>
              <p
                className={cn(
                  "text-[22px] font-semibold leading-tight tracking-[-0.02em] tabular-nums",
                  paused ? "text-black/35 dark:text-white/35" : urgent ? "text-red-600 dark:text-red-400" : "text-black dark:text-white",
                )}
              >
                {formatCountdown(msLeft)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleDownload} disabled={logs.length === 0} className={cn(headerSecondaryButton, "flex-1 sm:flex-none")}>
              <Download className="h-3.5 w-3.5" /> Download
            </button>
            {(showRetentionControls || isSuperadmin) && (
              <button onClick={togglePause} className={cn(paused ? headerPrimaryButton : headerSecondaryButton, "flex-1 sm:flex-none")}>
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {paused ? "Resume" : "Pause"}
              </button>
            )}
          </div>
        </div>
        <div
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"
          role="progressbar"
          aria-label="Time left in this retention cycle"
          aria-valuenow={Math.round(progressPct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cn("h-full rounded-full transition-[width] duration-1000 ease-linear", paused ? "bg-black/20 dark:bg-white/25" : urgent ? "bg-red-500" : "bg-accent")}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] text-black/40 dark:text-white/35">
          Cycle started {formatDateTime(new Date(cycleStart).toISOString())}
          {paused && " · paused by an admin"}
        </p>
      </Panel>

      {/* Log list */}
      <Panel>
        <div className="flex flex-col gap-2.5 border-b border-black/[0.05] px-4 py-3 sm:px-5 lg:flex-row lg:items-center dark:border-white/[0.06]">
          <SearchField value={filters.search} onChange={(search) => setFilters((f) => ({ ...f, search }))} placeholder="Action, entity or detail" className="lg:w-64" />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center lg:ml-auto">
            <Select value={filters.module} onValueChange={(module) => setFilters((f) => ({ ...f, module }))}>
              <SelectTrigger aria-label="Module" className="col-span-2 h-9 rounded-[10px] border-none bg-black/[0.05] text-[13px] sm:w-40 dark:bg-white/[0.08]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODULE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input
              type="date"
              aria-label="From"
              value={filters.dateFrom}
              max={filters.dateTo || undefined}
              onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
              className={cn(fieldClass, "sm:w-[140px]")}
            />
            <input
              type="date"
              aria-label="To"
              value={filters.dateTo}
              min={filters.dateFrom || undefined}
              onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
              className={cn(fieldClass, "sm:w-[140px]")}
            />
            <button onClick={() => fetchLogs(true)} disabled={refreshing} className={cn(headerIconButton, "hidden sm:inline-flex")} aria-label="Refresh" title="Refresh">
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            </button>
          </div>
        </div>

        {filtering && (
          <div className="flex items-center justify-between border-b border-black/[0.05] px-4 py-2 text-[12px] text-black/50 sm:px-5 dark:border-white/[0.06] dark:text-white/45">
            <span className="tabular-nums">
              {filteredLogs.length} of {logs.length} logs
            </span>
            <button onClick={() => setFilters(EMPTY_FILTERS)} className="font-medium text-accent hover:underline">
              Clear
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <PremiumSpinner className="h-6 w-6" />
          </div>
        ) : filteredLogs.length === 0 ? (
          filtering ? (
            <EmptyState icon={SearchX} title="No matches" description="No log fits these filters." />
          ) : (
            <EmptyState icon={FileText} title="No activity yet" description="Actions taken in the dashboard are recorded here." />
          )
        ) : (
          <>
            <ul className={listDivider}>
              {rows.map((log) => {
                const role = roleOf(log.details);
                const summary = summarise(log.details);
                const open = expanded === log.id;
                return (
                  <li key={log.id}>
                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : log.id)}
                      aria-expanded={open}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-black/[0.018] sm:px-5 dark:hover:bg-white/[0.025]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <StatusPill tone={toneForAction(log.action)}>{humanise(log.action)}</StatusPill>
                          <span className="text-[13px] font-medium text-black dark:text-white">{humanise(log.entity_type)}</span>
                          {log.module && <span className="text-[12px] text-black/40 dark:text-white/40">in {humanise(log.module)}</span>}
                        </div>
                        {summary && <p className={cn("mt-1 text-[12px] text-black/50 dark:text-white/45", open ? "break-words" : "truncate")}>{summary}</p>}
                        <p className="mt-1 text-[11px] text-black/40 tabular-nums dark:text-white/35">
                          {formatDateTime(log.created_at)}
                          {role && ` · ${titleCase(role)}`}
                          {isSuperadmin && ` · actor ${log.actor_id.slice(0, 8)}`}
                        </p>
                      </div>
                      <ChevronDown className={cn("mt-1 h-4 w-4 shrink-0 text-black/25 transition-transform duration-200 ease-apple dark:text-white/25", open && "rotate-180")} />
                    </button>
                    {open && (
                      <div className="animate-rise-in px-4 pb-3 sm:px-5">
                        <pre className="max-h-64 overflow-auto rounded-[10px] bg-black/[0.035] p-3 font-mono text-[11px] leading-relaxed text-black/70 dark:bg-white/[0.05] dark:text-white/65">
                          {JSON.stringify({ details: log.details, entity_id: log.entity_id, actor_id: log.actor_id, ip_address: log.ip_address }, null, 2)}
                        </pre>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <Pager page={page} pageCount={Math.ceil(filteredLogs.length / PAGE_SIZE)} onPage={setPage} total={filteredLogs.length} pageSize={PAGE_SIZE} />
          </>
        )}
      </Panel>

      {/* Opens by itself when the retention window runs out */}
      <Dialog open={showExpiredDialog} onOpenChange={() => {}}>
        <DialogContent
          sheetOnMobile
          className="sm:max-w-[440px] dark:bg-[#1c1c1e] [&>button.absolute]:hidden"
          style={{ fontFamily: APPLE_FONT }}
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-600 dark:text-red-400">
            <Clock className="h-5 w-5" />
          </span>
          <DialogTitle className={cn(sheetTitleClass, "mt-3 text-center")}>Time to clear the logs</DialogTitle>
          <DialogDescription className={cn(sheetDescriptionClass, "text-center")}>
            The 72-hour window has ended. Download a copy first: {logs.length} {logs.length === 1 ? "entry" : "entries"} will be deleted for good.
          </DialogDescription>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button onClick={handleDownload} disabled={logs.length === 0} className={cn(secondaryActionClass, "h-12 sm:flex-1")}>
              <Download className="h-4 w-4" /> Download
            </button>
            <button onClick={handleDeleteAndReset} disabled={deleting} className={cn(primaryActionClass, "bg-red-600 hover:bg-red-600/90 dark:bg-red-600 dark:text-white dark:hover:bg-red-600/90 sm:flex-1")}>
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Delete and restart
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
