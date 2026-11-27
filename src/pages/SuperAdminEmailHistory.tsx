import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2, Mail, MailCheck, RefreshCw, SearchX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AdminPage,
  EmptyState,
  Pager,
  Panel,
  SearchField,
  StatTile,
  StatusPill,
  formatDateTime,
  headerIconButton,
  listDivider,
} from "@/components/pageKit";
import { cn } from "@/lib/utils";

interface EmailLog {
  id: string;
  sent_at: string;
  recipient_email: string;
  recipient_name: string | null;
  org_id: string | null;
  subject: string;
  email_type: string;
  status: string;
  resend_id: string | null;
  error_message: string | null;
  metadata: Record<string, unknown>;
}

const EMAIL_TYPE_LABELS: Record<string, string> = {
  login: "Login alert",
  logout: "Logout notice",
  signup: "Welcome",
  password_reset: "Password reset",
  otp: "OTP",
  kyc_approved: "KYC approved",
  superadmin_message: "Admin message",
};

type Range = "all" | "today" | "7days" | "30days";
type StatusFilter = "all" | "sent" | "failed";
const RANGE_LABEL: Record<Range, string> = { all: "All time", today: "Today", "7days": "Last 7 days", "30days": "Last 30 days" };
const PAGE_SIZE = 50;
const DAY = 24 * 60 * 60 * 1000;

function rangeStart(range: Range) {
  const now = new Date();
  if (range === "today") return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === "7days") return new Date(Date.now() - 7 * DAY);
  if (range === "30days") return new Date(Date.now() - 30 * DAY);
  return null;
}

// email_logs isn't in the generated Supabase types yet
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const emailLogs = () => (supabase as any).from("email_logs");

export default function SuperAdminEmailHistory() {
  const { hasPanelAccess, loading: authLoading } = useSuperadmin();

  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [summary, setSummary] = useState({ sent: 0, failed: 0 });
  const [firstLoad, setFirstLoad] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [range, setRange] = useState<Range>("all");

  // Debounce typing so each keystroke doesn't hit the database
  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => setPage(1), [searchQuery, typeFilter, statusFilter, range]);

  const fetchLogs = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setRefreshing(true);
      else setFetching(true);
      try {
        const from = (page - 1) * PAGE_SIZE;
        const cutoff = rangeStart(range)?.toISOString();

        let query = emailLogs().select("*", { count: "exact" }).order("sent_at", { ascending: false }).range(from, from + PAGE_SIZE - 1);
        if (cutoff) query = query.gte("sent_at", cutoff);
        if (typeFilter !== "all") query = query.eq("email_type", typeFilter);
        if (statusFilter !== "all") query = query.eq("status", statusFilter);
        if (searchQuery) {
          const q = searchQuery.replace(/[%,()]/g, "");
          query = query.or(`recipient_email.ilike.%${q}%,recipient_name.ilike.%${q}%,subject.ilike.%${q}%`);
        }

        // Delivery totals for the chosen period, independent of the other filters
        const countFor = (status: string) => {
          let q = emailLogs().select("id", { count: "exact", head: true }).eq("status", status);
          if (cutoff) q = q.gte("sent_at", cutoff);
          return q;
        };

        const [list, sent, failed] = await Promise.all([query, countFor("sent"), countFor("failed")]);
        if (list.error) throw list.error;

        setLogs((list.data as EmailLog[]) || []);
        setTotalCount(list.count ?? 0);
        setSummary({ sent: sent.count ?? 0, failed: failed.count ?? 0 });
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : "Failed to fetch email history");
      } finally {
        setFirstLoad(false);
        setFetching(false);
        setRefreshing(false);
      }
    },
    [page, range, typeFilter, statusFilter, searchQuery],
  );

  useEffect(() => {
    if (hasPanelAccess) fetchLogs();
  }, [hasPanelAccess, fetchLogs]);

  if (authLoading || firstLoad) return <PremiumLoader fullScreen message="Loading email history..." variant="list" />;
  if (!hasPanelAccess) return null;

  const total = summary.sent + summary.failed;
  const rate = total ? Math.round((summary.sent / total) * 1000) / 10 : null;
  const filtering = !!(searchInput || typeFilter !== "all" || statusFilter !== "all");

  const clearFilters = () => {
    setSearchInput("");
    setSearchQuery("");
    setTypeFilter("all");
    setStatusFilter("all");
  };

  return (
    <AdminPage
      title="Email History"
      description="Every email the platform has sent, and whether it reached the inbox."
      actions={
        <>
          <SegmentedControl<Range>
            label="Date range"
            value={range}
            onChange={setRange}
            options={[
              { value: "all", label: "All" },
              { value: "today", label: "Today" },
              { value: "7days", label: "7D" },
              { value: "30days", label: "30D" },
            ]}
          />
          <button onClick={() => fetchLogs(true)} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          </button>
        </>
      }
    >
      <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile icon={Mail} label="Sent" value={total.toLocaleString()} detail={RANGE_LABEL[range]} onClick={() => setStatusFilter("all")} />
        <StatTile
          icon={MailCheck}
          tone="positive"
          label="Delivered"
          value={rate === null ? "—" : `${rate}%`}
          detail={`${summary.sent.toLocaleString()} emails`}
          onClick={() => setStatusFilter("sent")}
        />
        <StatTile
          icon={AlertCircle}
          tone={summary.failed ? "critical" : "neutral"}
          label="Failed"
          value={summary.failed.toLocaleString()}
          detail={summary.failed ? "Tap to see why" : "Nothing bounced"}
          onClick={() => setStatusFilter("failed")}
          className="col-span-2 lg:col-span-1"
        />
      </section>

      <Panel>
        <div className="flex flex-col gap-2.5 border-b border-black/[0.05] px-4 py-3 sm:px-5 lg:flex-row lg:items-center dark:border-white/[0.06]">
          <SearchField value={searchInput} onChange={setSearchInput} placeholder="Recipient or subject" className="lg:w-64" />
          <div className="flex items-center gap-2 lg:ml-auto">
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger aria-label="Email type" className="h-9 flex-1 rounded-[10px] border-none bg-black/[0.05] text-[13px] sm:w-40 sm:flex-none dark:bg-white/[0.08]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {Object.entries(EMAIL_TYPE_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <SegmentedControl<StatusFilter>
              label="Delivery status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "All" },
                { value: "sent", label: "Delivered" },
                { value: "failed", label: "Failed" },
              ]}
            />
          </div>
        </div>

        {filtering && (
          <div className="flex items-center justify-between border-b border-black/[0.05] px-4 py-2 text-[12px] text-black/50 sm:px-5 dark:border-white/[0.06] dark:text-white/45">
            <span className="tabular-nums">{totalCount.toLocaleString()} matching</span>
            <button onClick={clearFilters} className="font-medium text-accent hover:underline">
              Clear
            </button>
          </div>
        )}

        <div className={cn("relative transition-opacity duration-200", fetching && "opacity-50")}>
          {fetching && (
            <Loader2 className="absolute right-4 top-3 z-10 h-4 w-4 animate-spin text-black/30 dark:text-white/30" aria-label="Loading" />
          )}
          {logs.length === 0 ? (
            filtering ? (
              <EmptyState icon={SearchX} title="No matches" description="No email fits these filters." />
            ) : (
              <EmptyState icon={Mail} title="No emails" description={`Nothing was sent in this period (${RANGE_LABEL[range].toLowerCase()}).`} />
            )
          ) : (
            <ul className={listDivider}>
              {logs.map((log) => {
                const delivered = log.status === "sent";
                const open = expanded === log.id;
                return (
                  <li key={log.id}>
                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : log.id)}
                      aria-expanded={open}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-black/[0.018] sm:px-5 dark:hover:bg-white/[0.025]"
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                          delivered ? "bg-black/[0.05] text-black/45 dark:bg-white/[0.08] dark:text-white/45" : "bg-red-500/10 text-red-600 dark:text-red-400",
                        )}
                      >
                        {delivered ? <Mail className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="truncate text-[13px] font-medium text-black dark:text-white">{log.subject}</p>
                          <p className="hidden shrink-0 text-[11px] text-black/40 tabular-nums sm:block dark:text-white/35">{formatDateTime(log.sent_at)}</p>
                        </div>
                        <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                          {log.recipient_name ? `${log.recipient_name} · ` : ""}
                          {log.recipient_email}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <StatusPill tone={delivered ? "positive" : "critical"}>{delivered ? "Delivered" : "Failed"}</StatusPill>
                          <StatusPill tone="neutral">{EMAIL_TYPE_LABELS[log.email_type] ?? log.email_type}</StatusPill>
                          <span className="text-[11px] text-black/40 tabular-nums sm:hidden dark:text-white/35">{formatDateTime(log.sent_at)}</span>
                        </div>
                      </div>
                      <ChevronDown className={cn("mt-1 h-4 w-4 shrink-0 text-black/25 transition-transform duration-200 ease-apple dark:text-white/25", open && "rotate-180")} />
                    </button>
                    {open && (
                      <div className="animate-rise-in space-y-2 pb-3 pl-[60px] pr-4 sm:pr-5">
                        {log.error_message && (
                          <p className="rounded-[10px] bg-red-500/[0.06] px-3 py-2 text-[12px] leading-relaxed text-red-700 dark:bg-red-500/10 dark:text-red-300">{log.error_message}</p>
                        )}
                        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
                          <dt className="text-black/40 dark:text-white/40">Provider ID</dt>
                          <dd className="truncate font-mono text-black/70 dark:text-white/65">{log.resend_id || "—"}</dd>
                          <dt className="text-black/40 dark:text-white/40">Organisation</dt>
                          <dd className="truncate font-mono text-black/70 dark:text-white/65">{log.org_id || "—"}</dd>
                        </dl>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {totalCount > PAGE_SIZE && (
          <Pager page={page} pageCount={Math.ceil(totalCount / PAGE_SIZE)} onPage={setPage} total={totalCount} pageSize={PAGE_SIZE} />
        )}
      </Panel>
    </AdminPage>
  );
}
