import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowDownRight, ArrowUpRight, Info, Sparkles, TrendingDown, UserPlus, Users, Wallet } from "lucide-react";
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { SidebarInset } from "@/components/ui/sidebar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EphemeralAIDialog } from "@/components/EphemeralAIDialog";
import { PremiumLoader } from "@/components/PremiumLoader";
import { FloatingSupport } from "@/components/FloatingSupport";
import { getDashboardDataSource } from "@/lib/dataSource";
import { card } from "@/lib/appleLayout";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { SegmentedControl } from "@/components/SegmentedControl";
import { PageBody, PageHeader, Panel, StatTile, headerPrimaryButton, headerSecondaryButton } from "@/components/pageKit";
import {
  AreaGradient,
  CHART_PRIMARY,
  ChartEmpty,
  ChartTooltip,
  DonutActiveShape,
  chartActiveDot,
  chartAxisProps,
  chartColor,
  chartCursorBar,
  chartCursorLine,
  chartGridProps,
  chartTooltipMotion,
  foldIntoOther,
  formatNaira,
  formatNairaCompact,
  nairaAxisFormatter,
  useChartMotion,
} from "@/components/charts/chartKit";

type Range = "6" | "12";

const RANGE_OPTIONS = [
  { value: "6", label: "6M" },
  { value: "12", label: "12M" },
] as const;

/** A quiet "i" that explains how a figure is worked out */
function Explain({ title, description, formula }: { title: string; description: string; formula?: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`About ${title}`}
          onClick={(e) => e.stopPropagation()}
          className="flex h-6 w-6 items-center justify-center rounded-full text-black/25 transition-colors hover:bg-black/[0.05] hover:text-black/60 data-[state=open]:bg-black/[0.05] data-[state=open]:text-black/60 dark:text-white/30 dark:hover:bg-white/10 dark:hover:text-white/70"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-4" side="bottom" align="end">
        <p className="text-[13px] font-semibold text-black dark:text-white">{title}</p>
        <p className="mt-1 text-[12px] leading-relaxed text-black/55 dark:text-white/55">{description}</p>
        {formula && (
          <code className="mt-3 block rounded-[8px] bg-black/[0.04] px-2.5 py-1.5 text-[11px] text-black/70 dark:bg-white/[0.06] dark:text-white/70">{formula}</code>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Change against the previous month, as a small coloured pill */
function Delta({ value, suffix = "vs last month" }: { value: number; suffix?: string }) {
  if (!Number.isFinite(value) || value === 0) {
    return <span className="text-[12px] text-black/40 dark:text-white/40">No change {suffix}</span>;
  }
  const up = value > 0;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-black/45 dark:text-white/40">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
          up ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-red-500/10 text-red-600 dark:text-red-400",
        )}
      >
        <Arrow className="h-3 w-3" strokeWidth={2.5} />
        {Math.abs(value)}%
      </span>
      {suffix}
    </span>
  );
}

export default function DashboardAnalytics() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    totalRevenue: 0,
    currentMonthRevenue: 0,
    mrr: 0,
    revenueGrowth: 0,
    activeSubscribers: 0,
    subscriberGrowth: 0,
    averageRevenue: 0,
    churnRate: 0,
  });

  const [revenueData, setRevenueData] = useState<Array<{ month: string; revenue: number }>>([]);
  const [planDistribution, setPlanDistribution] = useState<Array<{ name: string; value: number }>>([]);
  const [subscriberTrend, setSubscriberTrend] = useState<Array<{ month: string; subscribers: number }>>([]);
  const [range, setRange] = useState<Range>("12");
  const [activePlanIndex, setActivePlanIndex] = useState<number | undefined>(undefined);
  const chartMotion = useChartMotion();
  const barMotion = useChartMotion(120);

  useEffect(() => {
    fetchAnalyticsData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAnalyticsData = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        navigate("/auth");
        return;
      }

      let orgId = null;
      const { data: ownedOrg } = await supabase.from("organizations").select("id").eq("user_id", user.id).maybeSingle();
      if (ownedOrg) {
        orgId = ownedOrg.id;
      } else {
        const { data: membership } = await supabase.from("organization_members").select("org_id").eq("user_id", user.id).maybeSingle();
        if (membership) orgId = membership.org_id;
      }
      if (!orgId) return;

      const { data: analyticsData, error: analyticsError } = await supabase.functions.invoke("fetch-paystack-analytics", {
        body: { orgId, dataSource: getDashboardDataSource() },
      });

      if (analyticsError || !analyticsData) {
        throw analyticsError || new Error("No data returned");
      }

      setRevenueData(analyticsData.revenueTrend || []);
      setSubscriberTrend(analyticsData.subscriberTrend || []);
      setPlanDistribution(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        analyticsData.planDistribution ? analyticsData.planDistribution.map((p: any) => ({ name: p.name, value: p.count })) : [],
      );

      const trend = analyticsData.revenueTrend || [];
      const currentMonthRev = trend.length > 0 ? trend[trend.length - 1].revenue : 0;
      const prevMonthRev = trend.length > 1 ? trend[trend.length - 2].revenue : 0;
      const revGrowth = prevMonthRev > 0 ? ((currentMonthRev - prevMonthRev) / prevMonthRev) * 100 : 0;

      setStats({
        totalRevenue: analyticsData.totalRevenue || 0,
        currentMonthRevenue: currentMonthRev,
        mrr: analyticsData.recurringRevenue || 0,
        revenueGrowth: Math.round(revGrowth * 10) / 10,
        activeSubscribers: analyticsData.activeSubscribers || 0,
        subscriberGrowth: analyticsData.subscriberGrowthRate || 0,
        averageRevenue: analyticsData.arpu || 0,
        churnRate: analyticsData.churnRate || 0,
      });
    } catch (error) {
      console.error("Error fetching analytics natively:", error);
      toast.error("Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  const aiButton = (variant: "header" | "card") => (
    <EphemeralAIDialog
      analyticsData={{
        totalRevenue: stats.totalRevenue,
        revenueGrowth: stats.revenueGrowth,
        activeSubscribers: stats.activeSubscribers,
        subscriberGrowth: stats.subscriberGrowth,
        averageRevenue: stats.averageRevenue,
        churnRate: stats.churnRate,
        revenueData,
        planDistribution,
      }}
    >
      {variant === "header" ? (
        <button className={headerPrimaryButton} disabled={loading}>
          <Sparkles className="h-3.5 w-3.5" />
          AI report
        </button>
      ) : (
        <button className={cn(headerSecondaryButton, "h-9 px-4 text-[13px]")}>Generate report</button>
      )}
    </EphemeralAIDialog>
  );

  const header = <PageHeader title="Analytics" actions={aiButton("header")} />;

  if (loading) {
    return (
      <SidebarInset className="flex flex-1 flex-col">
        {header}
        <PremiumLoader message="Loading analytics" variant="analytics" />
        <FloatingSupport />
      </SidebarInset>
    );
  }

  const months = Number(range);
  const revenueSeries = revenueData.slice(-months);
  const acquisitionSeries = subscriberTrend.slice(-months);
  const revenueMax = revenueSeries.reduce((max, point) => Math.max(max, point.revenue), 0);
  const hasRevenue = revenueSeries.some((point) => point.revenue > 0);
  const hasAcquisitions = acquisitionSeries.some((point) => point.subscribers > 0);
  const rangeRevenue = revenueSeries.reduce((sum, point) => sum + point.revenue, 0);
  const newThisMonth = subscriberTrend.length > 0 ? subscriberTrend[subscriberTrend.length - 1].subscribers : 0;
  const newInRange = acquisitionSeries.reduce((sum, point) => sum + point.subscribers, 0);

  // Plans keep their colour by position in the API's plan list; a long tail folds into "Other"
  const planSlices = foldIntoOther(
    planDistribution.map((plan, index) => ({ ...plan, color: chartColor(index) })),
    6,
  );
  const planTotal = planSlices.reduce((sum, plan) => sum + plan.value, 0);
  const activePlan = activePlanIndex !== undefined ? planSlices[activePlanIndex] : undefined;

  return (
    <SidebarInset className="flex flex-1 flex-col">
      {header}

      <PageBody>
        {/* ── Revenue ─────────────────────────────────────────── */}
        <section className={cn(card, "overflow-hidden")}>
          <div className="flex flex-col gap-5 px-4 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:pt-6">
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="text-[13px] font-medium text-black/50 dark:text-white/50">Revenue this month</p>
                <Explain
                  title="Current month revenue"
                  description="Everything paid to you this calendar month, from subscriptions and one-time payments, minus refunds on those payments. The change compares it with last month."
                  formula="Σ(payments this month) − refunds on them"
                />
              </div>
              <p
                className="mt-1.5 truncate text-[34px] font-semibold leading-none tracking-[-0.035em] text-black tabular-nums sm:text-[42px] dark:text-white"
                title={formatNaira(stats.currentMonthRevenue)}
              >
                <AnimatedNumber value={stats.currentMonthRevenue} format={formatNaira} />
              </p>
              <div className="mt-2.5">
                <Delta value={stats.revenueGrowth} />
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-8 gap-y-1 border-t border-black/[0.05] pt-4 sm:border-0 sm:pt-1 sm:text-right dark:border-white/[0.06]">
              <div>
                <dt className="flex items-center gap-0.5 text-[12px] text-black/45 sm:justify-end dark:text-white/40">
                  MRR
                  <Explain
                    title="Monthly recurring revenue"
                    description="What your active subscriptions bring in each month. Each one counts at its monthly equivalent: a yearly plan adds a twelfth of its price, a weekly plan about 4.33 times its price."
                    formula="Σ(price × charges per month) for active subscriptions"
                  />
                </dt>
                <dd className="text-[17px] font-semibold tracking-[-0.02em] text-black tabular-nums dark:text-white" title={formatNaira(stats.mrr)}>
                  <AnimatedNumber value={stats.mrr} format={formatNairaCompact} />
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-0.5 text-[12px] text-black/45 sm:justify-end dark:text-white/40">
                  Lifetime
                  <Explain
                    title="Lifetime revenue"
                    description="Everything paid to you since you joined, from subscriptions and one-time payments, minus refunds. The same figure as Total revenue on the Overview."
                    formula="Σ(all payments) − Σ(refunds)"
                  />
                </dt>
                <dd className="text-[17px] font-semibold tracking-[-0.02em] text-black tabular-nums dark:text-white" title={formatNaira(stats.totalRevenue)}>
                  <AnimatedNumber value={stats.totalRevenue} format={formatNairaCompact} />
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 px-4 sm:px-6">
            <p className="text-[12px] text-black/45 tabular-nums dark:text-white/40">
              {formatNaira(rangeRevenue)} in the last {months} months
            </p>
            <SegmentedControl<Range> label="Chart range" value={range} onChange={setRange} options={RANGE_OPTIONS} />
          </div>

          <div className="h-[220px] px-1 pb-3 pt-2 sm:h-[260px] sm:px-3">
            {hasRevenue ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart key={range} data={revenueSeries} margin={{ top: 12, right: 14, left: 0, bottom: 0 }}>
                  <defs>
                    <AreaGradient id="analyticsRevenueWash" color={CHART_PRIMARY} />
                  </defs>
                  <CartesianGrid {...chartGridProps} />
                  <XAxis dataKey="month" {...chartAxisProps} dy={6} minTickGap={12} tickFormatter={(v) => String(v).split(" ")[0]} />
                  <YAxis {...chartAxisProps} width={54} allowDecimals={false} tickFormatter={nairaAxisFormatter(revenueMax)} />
                  <Tooltip {...chartTooltipMotion} cursor={chartCursorLine} content={<ChartTooltip valueFormatter={formatNaira} />} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke={CHART_PRIMARY}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="url(#analyticsRevenueWash)"
                    activeDot={chartActiveDot(CHART_PRIMARY)}
                    {...chartMotion}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmpty message="Revenue will chart here once payments arrive" />
            )}
          </div>
        </section>

        {/* ── Subscribers ─────────────────────────────────────── */}
        <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            icon={Users}
            tone="accent"
            label="Active subscribers"
            value={<AnimatedNumber value={stats.activeSubscribers} />}
            detail={stats.subscriberGrowth ? `${stats.subscriberGrowth > 0 ? "+" : ""}${stats.subscriberGrowth}% growth` : "Steady"}
            corner={
              <Explain
                title="Active subscribers"
                description="Subscriptions that are currently active. Growth compares today's count with the number at the end of last month."
                formula="(active now − end of last month) ÷ end of last month × 100"
              />
            }
          />
          <StatTile
            icon={UserPlus}
            tone="accent"
            label="New this month"
            value={<AnimatedNumber value={newThisMonth} />}
            detail={`${newInRange.toLocaleString()} in ${months} months`}
          />
          <StatTile
            icon={Wallet}
            tone="accent"
            label="Revenue per subscriber"
            value={<AnimatedNumber value={stats.averageRevenue} format={formatNairaCompact} />}
            detail="Monthly average"
            corner={
              <Explain
                title="Average revenue per user"
                description="What each subscriber brought in, on average, per month. Worked out for every month with revenue, using that month's average number of subscribers, then averaged."
                formula="avg of (month revenue ÷ avg subscribers that month)"
              />
            }
          />
          <StatTile
            icon={TrendingDown}
            tone={stats.churnRate > 10 ? "warning" : "accent"}
            label="Churn rate"
            value={<AnimatedNumber value={stats.churnRate} format={(v) => `${Math.round(v * 10) / 10}%`} />}
            detail="Lost this month"
            corner={
              <Explain
                title="Churn rate"
                description="The share of subscribers you had at the start of this month who cancelled, stopped renewing or hit a payment problem during it."
                formula="(lost this month ÷ subscribers at start of month) × 100"
              />
            }
          />
        </section>

        {/* ── Breakdown ───────────────────────────────────────── */}
        <section className="grid grid-cols-1 gap-3 lg:grid-cols-5">
          <Panel title="New subscribers" subtitle={`Sign-ups per month, last ${months} months`} className="lg:col-span-3">
            <div className="h-[230px] px-1 pb-3 pt-3 sm:px-3">
              {hasAcquisitions ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart key={range} data={acquisitionSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid {...chartGridProps} />
                    <XAxis dataKey="month" {...chartAxisProps} dy={6} minTickGap={8} tickFormatter={(v) => String(v).split(" ")[0]} />
                    <YAxis {...chartAxisProps} allowDecimals={false} width={34} />
                    <Tooltip {...chartTooltipMotion} cursor={chartCursorBar} content={<ChartTooltip valueFormatter={(v) => `${Math.round(v)} new`} />} />
                    <Bar dataKey="subscribers" name="New subscribers" fill={CHART_PRIMARY} radius={[4, 4, 0, 0]} maxBarSize={24} {...barMotion} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ChartEmpty message={`No new subscribers in the last ${months} months`} />
              )}
            </div>
          </Panel>

          <Panel
            title="Plan split"
            subtitle="Active subscribers by plan"
            className="lg:col-span-2"
            actions={<Explain title="Plan split" description="How your active subscribers are spread across your plans." />}
          >
            {planSlices.length === 0 ? (
              <div className="h-[230px]">
                <ChartEmpty message="No active plans yet" />
              </div>
            ) : (
              <div className="flex flex-col gap-4 px-4 pb-4 pt-2 sm:flex-row sm:items-center lg:flex-col lg:items-stretch xl:flex-row xl:items-center sm:px-5">
                <div className="relative mx-auto h-[176px] w-[176px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={planSlices}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={82}
                        startAngle={90}
                        endAngle={-270}
                        stroke="#fff"
                        strokeWidth={2}
                        cornerRadius={4}
                        activeIndex={activePlanIndex}
                        activeShape={DonutActiveShape}
                        onMouseEnter={(_, index) => setActivePlanIndex(index)}
                        onMouseLeave={() => setActivePlanIndex(undefined)}
                        {...chartMotion}
                      >
                        {planSlices.map((plan, index) => (
                          <Cell
                            key={plan.name}
                            fill={plan.color}
                            fillOpacity={activePlanIndex === undefined || activePlanIndex === index ? 1 : 0.3}
                            style={{ transition: "fill-opacity 200ms var(--ease-out)", outline: "none" }}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[22px] font-semibold tracking-[-0.02em] text-black tabular-nums dark:text-white">
                      <AnimatedNumber value={activePlan ? activePlan.value : planTotal} duration={500} />
                    </span>
                    <span className="max-w-[96px] truncate text-[11px] text-black/45 dark:text-white/40">
                      {activePlan ? activePlan.name : "Subscribers"}
                    </span>
                  </div>
                </div>

                <ul className="min-w-0 flex-1 space-y-0.5">
                  {planSlices.map((plan, idx) => (
                    <li
                      key={plan.name}
                      onMouseEnter={() => setActivePlanIndex(idx)}
                      onMouseLeave={() => setActivePlanIndex(undefined)}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-[8px] px-2 py-1.5 transition-[background-color,opacity] duration-200 ease-apple",
                        activePlanIndex === idx && "bg-black/[0.035] dark:bg-white/[0.05]",
                        activePlanIndex !== undefined && activePlanIndex !== idx && "opacity-45",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: plan.color }} />
                        <span className="truncate text-[12px] text-black/70 dark:text-white/65" title={plan.name}>
                          {plan.name}
                        </span>
                      </span>
                      <span className="shrink-0 text-[12px] tabular-nums">
                        <span className="font-semibold text-black dark:text-white">{plan.value}</span>
                        <span className="ml-1.5 text-black/35 dark:text-white/35">{Math.round((plan.value / (planTotal || 1)) * 100)}%</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>
        </section>

        {/* ── AI ──────────────────────────────────────────────── */}
        <section className={cn(card, "flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5")}>
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-b from-accent/15 to-accent/5 text-accent">
              <Sparkles className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-black dark:text-white">Ask Recurra AI</p>
              <p className="mt-0.5 max-w-lg text-[12px] leading-relaxed text-black/45 dark:text-white/45">
                A written read of these numbers: what's driving revenue, where churn is coming from, and what to try next.
              </p>
            </div>
          </div>
          <div className="pl-[54px] sm:pl-0">{aiButton("card")}</div>
        </section>
      </PageBody>
      <FloatingSupport />
    </SidebarInset>
  );
}
