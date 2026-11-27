import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, Megaphone, RefreshCw, SearchX, TrendingUp, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  AdminPage,
  EmptyState,
  Initials,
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

interface ReferralSource {
  id: string;
  user_id: string | null;
  email: string;
  org_name: string | null;
  source: string;
  created_at: string;
}

const SOURCE_LABELS: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  snapchat: "Snapchat",
  google: "Google",
  from_a_friend: "From a friend",
  at_an_event: "At an event",
};
const ALL_SOURCES = Object.keys(SOURCE_LABELS);

type Range = "all" | "today" | "7days" | "30days";
const RANGE_LABEL: Record<Range, string> = { all: "all time", today: "today", "7days": "the last 7 days", "30days": "the last 30 days" };
const PAGE_SIZE = 25;
const DAY = 24 * 60 * 60 * 1000;

function rangeStart(range: Range) {
  const now = new Date();
  if (range === "today") return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === "7days") return new Date(Date.now() - 7 * DAY);
  if (range === "30days") return new Date(Date.now() - 30 * DAY);
  return null;
}

export default function SuperAdminOnboarding() {
  const { hasPanelAccess, loading: authLoading } = useSuperadmin();

  const [rows, setRows] = useState<ReferralSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<string | null>(null);
  const [range, setRange] = useState<Range>("all");
  const [page, setPage] = useState(1);

  const fetchData = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setRefreshing(true);
      try {
        // referral_sources isn't in the generated Supabase types yet
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let query = (supabase as any).from("referral_sources").select("*").order("created_at", { ascending: false }).limit(1000);
        const from = rangeStart(range);
        if (from) query = query.gte("created_at", from.toISOString());

        const { data, error } = await query;
        if (error) throw error;
        setRows((data as unknown as ReferralSource[]) || []);
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : "Failed to fetch onboarding data");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range],
  );

  useEffect(() => {
    if (hasPanelAccess) fetchData();
  }, [hasPanelAccess, fetchData]);

  const breakdown = useMemo(
    () =>
      ALL_SOURCES.map((source) => ({ source, label: SOURCE_LABELS[source], count: rows.filter((r) => r.source === source).length })).sort(
        (a, b) => b.count - a.count,
      ),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter(
      (r) => (!sourceFilter || r.source === sourceFilter) && (!q || r.email.toLowerCase().includes(q) || (r.org_name || "").toLowerCase().includes(q)),
    );
  }, [rows, searchQuery, sourceFilter]);

  useEffect(() => setPage(1), [searchQuery, sourceFilter, range]);

  if (authLoading || loading) return <PremiumLoader fullScreen message="Loading onboarding data..." variant="list" />;
  if (!hasPanelAccess) return null;

  const top = breakdown[0];
  const thisWeek = rows.filter((r) => new Date(r.created_at).getTime() >= Date.now() - 7 * DAY).length;
  const maxCount = Math.max(...breakdown.map((b) => b.count), 1);
  const filtering = !!(searchQuery || sourceFilter);
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminPage
      title="Onboarding"
      description="Where new organisations heard about Recurra, from the question asked at sign-up."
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
          <button onClick={() => fetchData(true)} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          </button>
        </>
      }
    >
      <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile icon={Users} tone="accent" label="Responses" value={rows.length} detail={`Sign-ups in ${RANGE_LABEL[range]}`} />
        <StatTile
          icon={TrendingUp}
          tone="positive"
          label="Top source"
          value={top && top.count > 0 ? top.label : "—"}
          detail={top && top.count > 0 ? `${top.count} of ${rows.length} (${Math.round((top.count / rows.length) * 100)}%)` : "No responses yet"}
          onClick={top && top.count > 0 ? () => setSourceFilter(top.source) : undefined}
        />
        <StatTile icon={CalendarDays} label="Last 7 days" value={thisWeek} detail="New responses" className="col-span-2 lg:col-span-1" />
      </section>

      <Panel title="Where they came from" subtitle="Tap a source to see who chose it">
        {rows.length === 0 ? (
          <EmptyState icon={Megaphone} title="No responses yet" description="Answers appear here as new organisations sign up." />
        ) : (
          <ul className="space-y-1 px-2 pb-3 pt-2 sm:px-3">
            {breakdown.map(({ source, label, count }) => {
              const pct = rows.length ? Math.round((count / rows.length) * 100) : 0;
              const active = sourceFilter === source;
              return (
                <li key={source}>
                  <button
                    type="button"
                    onClick={() => setSourceFilter(active ? null : source)}
                    aria-pressed={active}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[10px] px-2 py-2 text-left transition-colors sm:px-3",
                      active ? "bg-accent/[0.08]" : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
                    )}
                  >
                    <span className={cn("w-24 shrink-0 truncate text-[13px] sm:w-28", active ? "font-semibold text-black dark:text-white" : "text-black/70 dark:text-white/65")}>
                      {label}
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.07]">
                      <span
                        className={cn("block h-full rounded-full transition-[width] duration-700 ease-apple", active || !sourceFilter ? "bg-accent" : "bg-accent/35")}
                        style={{ width: `${(count / maxCount) * 100}%` }}
                      />
                    </span>
                    <span className="w-16 shrink-0 text-right text-[13px] tabular-nums">
                      <span className="font-semibold text-black dark:text-white">{count}</span>
                      <span className="ml-1 text-[11px] text-black/40 dark:text-white/40">{pct}%</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel>
        <div className="flex flex-col gap-2.5 border-b border-black/[0.05] px-4 py-3 sm:flex-row sm:items-center sm:px-5 dark:border-white/[0.06]">
          <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Email or organisation" className="sm:w-64" />
          <p className="text-[12px] text-black/45 tabular-nums sm:ml-auto dark:text-white/40">
            {filtered.length} of {rows.length}
            {sourceFilter && ` · ${SOURCE_LABELS[sourceFilter]}`}
            {filtering && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSourceFilter(null);
                }}
                className="ml-2 font-medium text-accent hover:underline"
              >
                Clear
              </button>
            )}
          </p>
        </div>

        {filtered.length === 0 ? (
          filtering ? (
            <EmptyState icon={SearchX} title="No matches" description="No response fits this search or source." />
          ) : (
            <EmptyState icon={Megaphone} title="No responses" description={`No one signed up in ${RANGE_LABEL[range]}.`} />
          )
        ) : (
          <>
            <ul className={listDivider}>
              {pageRows.map((row) => (
                <li key={row.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <Initials name={row.org_name || row.email} className="h-8 w-8 text-[11px]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-black dark:text-white">{row.org_name || row.email}</p>
                    <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                      {row.org_name ? `${row.email} · ` : ""}
                      {formatDateTime(row.created_at)}
                    </p>
                  </div>
                  <StatusPill tone="neutral">{SOURCE_LABELS[row.source] ?? row.source}</StatusPill>
                </li>
              ))}
            </ul>
            <Pager page={page} pageCount={Math.ceil(filtered.length / PAGE_SIZE)} onPage={setPage} total={filtered.length} pageSize={PAGE_SIZE} />
          </>
        )}
      </Panel>
    </AdminPage>
  );
}
