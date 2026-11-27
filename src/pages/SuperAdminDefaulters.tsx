import { useEffect, useMemo, useState, useCallback } from "react";
import { toast } from "sonner";
import { CheckCircle, CheckCircle2, Loader2, RefreshCw, SearchX } from "lucide-react";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import {
  AdminPage,
  EmptyState,
  Initials,
  Pager,
  Panel,
  SearchField,
  StatTile,
  StatusPill,
  formatDate,
  headerIconButton,
  listDivider,
  naira,
  rowSecondaryButton,
  type Tone,
} from "@/components/pageKit";
import { cn } from "@/lib/utils";

interface Defaulter {
  id: string;
  organization: string;
  org_id: string;
  email: string;
  customer_name: string;
  plan: string;
  amount: number;
  status: string;
  failure_reason: string;
  retry_count?: number;
  last_retry_at?: string;
  payment_failed_at?: string;
  next_payment_date?: string;
}

const PAGE_SIZE = 25;

const STATUS: Record<string, { label: string; tone: Tone }> = {
  attention: { label: "Payment failed", tone: "critical" },
  paused: { label: "Paused", tone: "warning" },
  "non-renewing": { label: "Non-renewing", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export default function SuperAdminDefaulters() {
  const { hasPanelAccess, loading: authLoading, invokeSuperadmin } = useSuperadmin();
  const [defaulters, setDefaulters] = useState<Defaulter[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const fetchDefaulters = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setRefreshing(true);
      try {
        const data = await invokeSuperadmin("get_defaulted_subscribers");
        setDefaulters(data.defaulted_subscribers || []);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (error: any) {
        toast.error(error.message || "Failed to fetch defaulters");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [invokeSuperadmin],
  );

  useEffect(() => {
    if (hasPanelAccess) fetchDefaulters();
  }, [hasPanelAccess, fetchDefaulters]);

  const handleMarkResolved = async (subscriberId: string) => {
    setActionLoading(subscriberId);
    try {
      await invokeSuperadmin("mark_payment_resolved", { subscriber_id: subscriberId });
      toast.success("Payment marked as resolved");
      fetchDefaulters();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to mark payment resolved");
    } finally {
      setActionLoading(null);
    }
  };

  const filteredDefaulters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return defaulters;
    return defaulters.filter((d) => `${d.email || ""} ${d.customer_name || ""} ${d.plan || ""} ${d.organization || ""}`.toLowerCase().includes(q));
  }, [defaulters, searchQuery]);

  useEffect(() => setPage(1), [searchQuery]);

  if (authLoading) return <PremiumLoader fullScreen message="Authenticating..." variant="list" />;
  if (!hasPanelAccess) return null;

  const owed = defaulters.reduce((sum, d) => sum + (d.amount || 0), 0);
  const failedCount = defaulters.filter((d) => d.status === "attention").length;
  const orgCount = new Set(defaulters.map((d) => d.org_id || d.organization)).size;
  const rows = filteredDefaulters.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminPage
      title="Defaulters"
      description="Subscribers across every organisation whose payments failed, paused or stopped renewing."
      actions={
        <button onClick={() => fetchDefaulters(true)} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
        </button>
      }
    >
      {!loading && defaulters.length > 0 && (
        <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatTile label="Outstanding" value={naira(owed)} detail={`${defaulters.length} subscribers`} tone="critical" />
          <StatTile label="Payment failed" value={failedCount} detail="Card declined or expired" tone={failedCount ? "critical" : "neutral"} />
          <StatTile label="Organisations affected" value={orgCount} detail="With at least one defaulter" className="col-span-2 lg:col-span-1" />
        </section>
      )}

      <Panel>
        <div className="border-b border-black/[0.05] px-4 py-3 sm:px-5 dark:border-white/[0.06]">
          <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Subscriber, organisation or plan" className="sm:max-w-sm" />
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-black/30 dark:text-white/30" />
          </div>
        ) : filteredDefaulters.length === 0 ? (
          searchQuery ? (
            <EmptyState icon={SearchX} title="No matches" description="No defaulter fits this search." />
          ) : (
            <EmptyState icon={CheckCircle2} tone="positive" title="No defaulters" description="Every subscriber on the platform is up to date." />
          )
        ) : (
          <>
            <ul className={listDivider}>
              {rows.map((d, index) => {
                const status = STATUS[d.status] ?? { label: d.failure_reason || d.status, tone: "neutral" as Tone };
                const resolvable = d.id && !d.id.startsWith("SUB_");
                const nextDate = d.next_payment_date || d.last_retry_at;
                return (
                  <li key={d.id || index} className="flex flex-col gap-3 px-4 py-3.5 sm:px-5 md:flex-row md:items-center md:gap-5">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <Initials name={d.customer_name || d.email} className="h-8 w-8 text-[11px]" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="truncate text-[13px] font-medium text-black dark:text-white">{d.customer_name || d.email}</p>
                          <p className="shrink-0 text-[13px] font-semibold text-black tabular-nums md:hidden dark:text-white">{naira(d.amount)}</p>
                        </div>
                        <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                          {d.organization || "—"} · {d.plan}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-black/45 dark:text-white/40">
                          <StatusPill tone={status.tone}>{status.label}</StatusPill>
                          {d.failure_reason && d.status in STATUS && <span className="max-w-[240px] truncate">{d.failure_reason}</span>}
                          {d.retry_count !== undefined && <span className="tabular-nums">{d.retry_count}/3 retries</span>}
                          {nextDate && <span className="tabular-nums">{d.next_payment_date ? "Next" : "Last tried"} {formatDate(nextDate)}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-3">
                      <p className="hidden min-w-[96px] text-right text-[14px] font-semibold text-black tabular-nums md:block dark:text-white">{naira(d.amount)}</p>
                      {resolvable && (
                        <button onClick={() => handleMarkResolved(d.id)} disabled={actionLoading === d.id} className={rowSecondaryButton}>
                          {actionLoading === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
                          Resolve
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pager page={page} pageCount={Math.ceil(filteredDefaulters.length / PAGE_SIZE)} onPage={setPage} total={filteredDefaulters.length} pageSize={PAGE_SIZE} />
          </>
        )}
      </Panel>
    </AdminPage>
  );
}
