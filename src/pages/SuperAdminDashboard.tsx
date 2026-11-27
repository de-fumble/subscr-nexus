import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cloud,
  Database,
  Info,
  Mail,
  RefreshCw,
  Scale,
  ShieldAlert,
  Users,
  Zap,
} from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SendNotificationDialog } from "@/components/SendNotificationDialog";
import { SuperAdminMessageDialog } from "@/components/SuperAdminMessageDialog";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { SegmentedControl } from "@/components/SegmentedControl";
import { RecurraLoop } from "@/components/OverviewHero";
import { AdminPage, Panel, StatTile, headerIconButton, headerSecondaryButton, listDivider, type Tone } from "@/components/pageKit";
import { getDashboardDataSource, setDashboardDataSource, type DashboardDataSource } from "@/lib/dataSource";
import {
  AreaGradient,
  CHART_PALETTE,
  ChartEmpty,
  ChartTooltip,
  chartActiveDot,
  chartAxisProps,
  chartCursorBar,
  chartCursorLine,
  chartGridProps,
  chartTooltipMotion,
  formatNaira,
  formatNairaCompact,
  nairaAxisFormatter,
  useChartMotion,
} from "@/components/charts/chartKit";

interface PlatformStats {
  total_organizations: number;
  active_organizations: number;
  suspended_organizations: number;
  total_subscribers: number;
  active_subscribers: number;
  defaulted_subscribers: number;
  total_revenue: number;
  platform_earnings: number;
  transaction_count: number;
  mrr: number;
  arr: number;
  failed_payments: number;
  pending_payouts: number;
  pending_deletions: number;
  pending_appeals: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  trend_data: any[];
}

const SOURCE_OPTIONS = [
  {
    value: "local",
    label: (
      <span className="flex items-center gap-1.5">
        <Database className="h-3 w-3" /> Recurra
      </span>
    ),
  },
  {
    value: "paystack",
    label: (
      <span className="flex items-center gap-1.5">
        <Cloud className="h-3 w-3" /> Paystack
      </span>
    ),
  },
] as const;

/* ── Info ─────────────────────────────────────────────────── */
function Explain({ title, description, formula, light }: { title: string; description: string; formula?: string; light?: boolean }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`About ${title}`}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "flex h-5 w-5 items-center justify-center rounded-full transition-colors",
            light
              ? "text-white/40 hover:bg-white/10 hover:text-white/80"
              : "text-black/25 hover:bg-black/[0.05] hover:text-black/60 dark:text-white/30 dark:hover:bg-white/10",
          )}
        >
          <Info className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-4" align="start" side="bottom">
        <p className="text-[13px] font-semibold text-black dark:text-white">{title}</p>
        <p className="mt-1 text-[12px] leading-relaxed text-black/55 dark:text-white/55">{description}</p>
        {formula && (
          <code className="mt-3 block rounded-[8px] bg-black/[0.04] px-2.5 py-1.5 text-[11px] text-black/70 dark:bg-white/[0.06] dark:text-white/70">{formula}</code>
        )}
      </PopoverContent>
    </Popover>
  );
}

/* ── Health ring ──────────────────────────────────────────── */
function HealthRing({ score, tone }: { score: number; tone: Tone }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const color = tone === "critical" ? "#ef4444" : tone === "warning" ? "#f59e0b" : "hsl(180 97% 32%)";
  return (
    <div className="relative h-[84px] w-[84px] shrink-0">
      <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="42" cy="42" r={radius} fill="none" stroke="currentColor" strokeWidth="7" className="text-black/[0.06] dark:text-white/10" />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - score / 100)}
          className="health-ring-arc"
          style={{ ["--ring-length" as string]: circumference }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[22px] font-semibold leading-none tracking-[-0.03em] text-black tabular-nums dark:text-white">
          <AnimatedNumber value={score} />
        </span>
        <span className="mt-0.5 text-[10px] text-black/35 dark:text-white/35">of 100</span>
      </div>
    </div>
  );
}

/* ── Queue row ────────────────────────────────────────────── */
function QueueRow({ icon: Icon, label, count, onClick }: { icon: React.ElementType; label: string; count: number; onClick?: () => void }) {
  const hasItems = count > 0;
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "group flex w-full items-center gap-3 px-4 py-3 text-left sm:px-5",
        onClick && "transition-colors duration-150 hover:bg-black/[0.02] dark:hover:bg-white/[0.03]",
      )}
    >
      <span
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px]",
          hasItems ? "bg-red-500/10 text-red-500" : "bg-black/[0.05] text-black/35 dark:bg-white/[0.08] dark:text-white/40",
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className={cn("flex-1 text-[13px]", hasItems ? "font-medium text-black dark:text-white" : "text-black/55 dark:text-white/50")}>{label}</span>
      {hasItems ? (
        <span className="min-w-[22px] rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[11px] font-semibold leading-none text-white tabular-nums">
          {count}
        </span>
      ) : (
        <CheckCircle2 className="h-4 w-4 text-black/20 dark:text-white/20" />
      )}
      {onClick && (
        <ChevronRight className="h-3.5 w-3.5 text-black/20 transition-transform duration-200 ease-apple group-hover:translate-x-0.5 dark:text-white/20" />
      )}
    </Comp>
  );
}

/* ── Dashboard ────────────────────────────────────────────── */
export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const { hasPanelAccess, loading: authLoading, invokeSuperadmin } = useSuperadmin();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
  const [dataSource, setDataSource] = useState<DashboardDataSource>(getDashboardDataSource());
  const areaMotion = useChartMotion();
  const areaMotionLate = useChartMotion(120);
  const barMotion = useChartMotion(80);

  useEffect(() => {
    setDashboardDataSource(dataSource);
  }, [dataSource]);

  const fetchData = async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    try {
      const statsData = await invokeSuperadmin("get_platform_stats", { data_source: dataSource });
      setStats(statsData);
      setLastRefreshed(new Date());
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to fetch data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (hasPanelAccess) fetchData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPanelAccess, dataSource]);

  if (authLoading || loading) return <PremiumLoader fullScreen message="Loading core panel..." variant="dashboard" />;
  if (!hasPanelAccess || !stats) return null;

  const s = stats;
  const trendData = s.trend_data || [];
  const revMax = Math.max(0, ...trendData.map((d) => Number(d.rev) || 0));

  const healthScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        100 -
          (s.failed_payments / Math.max(s.transaction_count, 1)) * 40 -
          (s.suspended_organizations / Math.max(s.total_organizations, 1)) * 30 -
          (s.defaulted_subscribers / Math.max(s.total_subscribers, 1)) * 20 -
          s.pending_appeals / 10,
      ),
    ),
  );
  const healthTone: Tone = healthScore >= 85 ? "positive" : healthScore >= 65 ? "warning" : "critical";
  const healthLabel = healthScore >= 85 ? "Healthy" : healthScore >= 65 ? "Fair" : "Needs attention";
  const pendingAlerts = s.pending_payouts + s.pending_deletions + s.pending_appeals + s.failed_payments;
  const pct = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : "0%");

  const description = (
    <>
      Updated {lastRefreshed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      {pendingAlerts > 0 && (
        <span className="text-red-500">
          {" "}
          · {pendingAlerts} {pendingAlerts === 1 ? "item needs" : "items need"} attention
        </span>
      )}
    </>
  );

  return (
    <AdminPage
      title="Overview"
      description={description}
      actions={
        <>
          <SegmentedControl<DashboardDataSource>
            label="Data source"
            value={dataSource}
            onChange={setDataSource}
            options={SOURCE_OPTIONS}
          />
          <button onClick={() => fetchData(true)} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          </button>
          <SendNotificationDialog
            trigger={
              <button className={headerSecondaryButton}>
                <Bell className="h-3.5 w-3.5" /> Notify
              </button>
            }
          />
          <SuperAdminMessageDialog
            trigger={
              <button className={headerSecondaryButton}>
                <Mail className="h-3.5 w-3.5" /> Email
              </button>
            }
          />
        </>
      }
    >
      {/* ── Brand hero: what the platform has moved ─────────────── */}
      <section className="overview-hero relative isolate overflow-hidden rounded-[22px] text-white">
        <RecurraLoop className="pointer-events-none absolute -right-[84px] -top-[76px] h-[280px] w-[280px] opacity-70 sm:-right-[90px] sm:-top-[60px] sm:h-[440px] sm:w-[440px] sm:opacity-90" />
        <div className="relative flex flex-col gap-8 p-5 sm:p-7">
          <div>
            <p className="flex items-center gap-1 text-[12px] font-medium text-white/60 sm:text-[13px]">
              Processing volume
              <Explain
                light
                title="Gross processing volume"
                description="The naira value of every successful transaction on Recurra since launch."
                formula="SUM(successful_transactions.amount)"
              />
            </p>
            <p className="mt-2 truncate text-[34px] font-semibold leading-none tracking-[-0.035em] tabular-nums sm:text-[46px]" title={formatNaira(s.total_revenue)}>
              <AnimatedNumber value={s.total_revenue} format={formatNaira} />
            </p>
            <p className="mt-2 text-[12px] text-white/55 tabular-nums">{s.transaction_count.toLocaleString()} successful transactions</p>
          </div>

          <dl className="grid max-w-[560px] grid-cols-3 gap-2 sm:gap-3">
            {[
              {
                label: "Earnings",
                value: s.platform_earnings,
                info: { title: "Platform earnings", description: "What Recurra has earned from the fee on each successful transaction.", formula: "transactions × platform fee" },
              },
              {
                label: "MRR",
                value: s.mrr,
                info: { title: "Monthly recurring revenue", description: "Predictable monthly revenue from every active subscription across all organisations. Each counts at its monthly equivalent: a yearly plan adds a twelfth of its price.", formula: "Σ(price × charges per month)" },
              },
              { label: "ARR", value: s.mrr * 12, info: { title: "Annual run rate", description: "MRR projected over twelve months.", formula: "MRR × 12" } },
            ].map((item) => (
              <div key={item.label} className="min-w-0 rounded-[14px] bg-white/[0.07] px-3 py-2.5 ring-1 ring-inset ring-white/10 backdrop-blur-md sm:px-4 sm:py-3">
                <dt className="flex items-center gap-0.5 text-[11px] font-medium text-white/55">
                  {item.label}
                  <span className="hidden sm:inline-flex">
                    <Explain light {...item.info} />
                  </span>
                </dt>
                <dd className="mt-1 truncate text-[16px] font-semibold tracking-[-0.02em] tabular-nums sm:text-[19px]" title={formatNaira(item.value)}>
                  <AnimatedNumber value={item.value} format={formatNairaCompact} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── At a glance ───────────────────────────────────────── */}
      <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          icon={Building2}
          tone="accent"
          label="Organizations"
          value={<AnimatedNumber value={s.total_organizations} />}
          detail={`${s.active_organizations} active${s.suspended_organizations > 0 ? ` · ${s.suspended_organizations} suspended` : ""}`}
          onClick={() => navigate("/superadmin/organizations")}
        />
        <StatTile
          icon={Users}
          tone="accent"
          label="Subscribers"
          value={<AnimatedNumber value={s.total_subscribers} />}
          detail={`${s.active_subscribers.toLocaleString()} active${s.defaulted_subscribers > 0 ? ` · ${s.defaulted_subscribers} defaulted` : ""}`}
        />
        <StatTile
          icon={Zap}
          tone={s.failed_payments > 0 ? "critical" : "neutral"}
          label="Failed payments"
          value={<AnimatedNumber value={s.failed_payments} />}
          detail={`${pct(s.failed_payments, s.transaction_count)} of transactions`}
        />
        <StatTile
          icon={Activity}
          tone="accent"
          label="Subscribers per org"
          value={s.active_organizations > 0 ? (s.active_subscribers / s.active_organizations).toFixed(1) : "—"}
          detail="Active, on average"
        />
      </section>

      {/* ── Growth + status ───────────────────────────────────── */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel
          title="Platform growth"
          subtitle="Organizations and subscribers over time"
          actions={
            <div className="flex items-center gap-3 text-[11px] text-black/50 dark:text-white/45">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CHART_PALETTE[0] }} /> Orgs
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CHART_PALETTE[1] }} /> Subscribers
              </span>
            </div>
          }
        >
          <div className="h-[240px] px-1 pb-3 pt-3 sm:px-3">
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 14, left: -12, bottom: 0 }}>
                  <defs>
                    <AreaGradient id="saGrowthOrgs" color={CHART_PALETTE[0]} />
                    <AreaGradient id="saGrowthSubs" color={CHART_PALETTE[1]} />
                  </defs>
                  <CartesianGrid {...chartGridProps} />
                  <XAxis dataKey="m" {...chartAxisProps} dy={6} minTickGap={12} />
                  <YAxis {...chartAxisProps} allowDecimals={false} />
                  <Tooltip {...chartTooltipMotion} cursor={chartCursorLine} content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="subs" name="Subscribers" stroke={CHART_PALETTE[1]} strokeWidth={2} fill="url(#saGrowthSubs)" activeDot={chartActiveDot(CHART_PALETTE[1])} {...areaMotion} />
                  <Area type="monotone" dataKey="orgs" name="Organizations" stroke={CHART_PALETTE[0]} strokeWidth={2} fill="url(#saGrowthOrgs)" activeDot={chartActiveDot(CHART_PALETTE[0])} {...areaMotionLate} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmpty message="Growth will chart here as organisations join" />
            )}
          </div>
        </Panel>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <Panel
            title="Health"
            actions={
              <Explain
                title="Platform health"
                description="A 0–100 score combining failed payments, suspended organisations, defaulted subscribers and open appeals."
                formula="100 − failed×40 − suspended×30 − defaulted×20 − appeals/10"
              />
            }
          >
            <div className="flex items-center gap-4 px-4 pb-4 pt-2 sm:px-5">
              <HealthRing score={healthScore} tone={healthTone} />
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "text-[13px] font-semibold",
                    healthTone === "positive" ? "text-accent" : healthTone === "warning" ? "text-amber-600" : "text-red-600",
                  )}
                >
                  {healthLabel}
                </p>
                <dl className="mt-1.5 space-y-1">
                  {[
                    { label: "Failed rate", val: pct(s.failed_payments, s.transaction_count), bad: s.failed_payments > 0 },
                    { label: "Suspended", val: pct(s.suspended_organizations, s.total_organizations), bad: s.suspended_organizations > 0 },
                    { label: "Defaulted", val: s.defaulted_subscribers.toLocaleString(), bad: s.defaulted_subscribers > 0 },
                  ].map(({ label, val, bad }) => (
                    <div key={label} className="flex items-center justify-between text-[12px]">
                      <dt className="text-black/45 dark:text-white/40">{label}</dt>
                      <dd className={cn("font-medium tabular-nums", bad ? "text-red-500" : "text-black/60 dark:text-white/55")}>{val}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </Panel>

          <Panel
            title="Needs attention"
            divided
            actions={
              pendingAlerts > 0 ? (
                <span className="flex items-center gap-1 text-[12px] font-semibold text-red-500 tabular-nums">
                  <AlertTriangle className="h-3.5 w-3.5" /> {pendingAlerts}
                </span>
              ) : (
                <span className="text-[12px] text-black/40 dark:text-white/40">All clear</span>
              )
            }
          >
            <div className={listDivider}>
              <QueueRow icon={Clock} label="Pending payouts" count={s.pending_payouts} onClick={() => navigate("/superadmin/payouts")} />
              <QueueRow icon={ShieldAlert} label="Deletion requests" count={s.pending_deletions} onClick={() => navigate("/superadmin/deletions")} />
              <QueueRow icon={Scale} label="Open appeals" count={s.pending_appeals} onClick={() => navigate("/superadmin/appeals")} />
              <QueueRow icon={Zap} label="Failed payments" count={s.failed_payments} />
            </div>
          </Panel>
        </div>
      </section>

      {/* ── Revenue trend + ratios ────────────────────────────── */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Panel
          title="Monthly volume"
          subtitle="Gross revenue processed each month"
          actions={
            <Explain title="Monthly volume" description="The total processed through Recurra in each calendar month." formula="Σ(monthly_processed_volume)" />
          }
        >
          <div className="h-[200px] px-1 pb-3 pt-3 sm:px-3">
            {revMax > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData} margin={{ top: 8, right: 14, left: -8, bottom: 0 }}>
                  <CartesianGrid {...chartGridProps} />
                  <XAxis dataKey="m" {...chartAxisProps} dy={6} minTickGap={12} />
                  <YAxis {...chartAxisProps} tickFormatter={nairaAxisFormatter(revMax)} />
                  <Tooltip {...chartTooltipMotion} cursor={chartCursorBar} content={<ChartTooltip valueFormatter={formatNaira} />} />
                  <Bar dataKey="rev" name="Volume" fill={CHART_PALETTE[0]} radius={[4, 4, 0, 0]} maxBarSize={24} {...barMotion} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmpty message="No volume processed yet" />
            )}
          </div>
        </Panel>

        <Panel title="Key ratios" divided>
          <div className="grid grid-cols-2 gap-px bg-black/[0.05] dark:bg-white/[0.06]">
            {[
              {
                label: "Paystack connected",
                value: `${s.active_organizations}`,
                sub: `of ${s.total_organizations} organisations`,
                info: { title: "Paystack connected", description: "Active organisations with valid Paystack live keys." },
              },
              {
                label: "Revenue per subscriber",
                value: s.total_subscribers > 0 ? formatNairaCompact(Math.round(s.total_revenue / s.total_subscribers)) : "—",
                sub: "Lifetime, estimated",
                info: { title: "Revenue per subscriber", description: "Estimated lifetime value of each subscriber.", formula: "total_revenue ÷ total_subscribers" },
              },
              {
                label: "Take rate",
                value: s.total_revenue > 0 ? `${((s.platform_earnings / s.total_revenue) * 100).toFixed(2)}%` : "—",
                sub: "Earnings ÷ volume",
                info: { title: "Take rate", description: "The share of gross volume Recurra keeps as revenue.", formula: "(platform_earnings ÷ total_revenue) × 100" },
              },
              {
                label: "MRR per organisation",
                value: s.active_organizations > 0 ? formatNairaCompact(Math.round(s.mrr / s.active_organizations)) : "—",
                sub: "Active organisations",
                info: { title: "MRR per organisation", description: "Average monthly recurring revenue for each active organisation.", formula: "MRR ÷ active_organizations" },
              },
            ].map(({ label, value, sub, info }) => (
              <div key={label} className="flex flex-col gap-1 bg-white px-4 py-4 sm:px-5 dark:bg-[#1c1c1e]">
                <div className="flex items-center gap-0.5">
                  <p className="truncate text-[12px] text-black/45 dark:text-white/40">{label}</p>
                  <Explain {...info} />
                </div>
                <p className="truncate text-[20px] font-semibold leading-none tracking-[-0.02em] text-black tabular-nums dark:text-white">{value}</p>
                <p className="truncate text-[11px] text-black/35 dark:text-white/35">{sub}</p>
              </div>
            ))}
          </div>
          <button
            onClick={() => navigate("/superadmin/organizations")}
            className="flex w-full items-center justify-between border-t border-black/[0.05] px-4 py-3 text-[13px] font-medium text-accent transition-colors hover:bg-accent/[0.04] sm:px-5 dark:border-white/[0.06]"
          >
            All organizations <ChevronRight className="h-4 w-4" />
          </button>
        </Panel>
      </section>
    </AdminPage>
  );
}
