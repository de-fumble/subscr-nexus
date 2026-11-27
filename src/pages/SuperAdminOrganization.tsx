import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle,
  CheckCircle2,
  Cloud,
  CreditCard,
  Database,
  Key,
  Loader2,
  Mail,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SuperAdminMessageDialog } from "@/components/SuperAdminMessageDialog";
import { SegmentedControl } from "@/components/SegmentedControl";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { ConfirmDialog, ReasonDialog } from "@/components/AdminDialogs";
import { OrgPaymentsTab, type OrgPaymentsData } from "@/components/superadmin/OrgPaymentsTab";
import { ProcessingCapPanel } from "@/components/superadmin/ProcessingCapPanel";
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
  formatDateTime,
  headerIconButton,
  headerPrimaryButton,
  headerSecondaryButton,
  listDivider,
  naira,
  rowSecondaryButton,
  titleCase,
  toneForStatus,
} from "@/components/pageKit";
import {
  primaryActionClass,
  secondaryActionClass,
  sheetDescriptionClass,
  sheetFieldClass,
  sheetLabelClass,
  sheetTitleClass,
} from "@/components/payments/paymentKit";
import {
  AreaGradient,
  CHART_OTHER,
  CHART_PALETTE,
  ChartEmpty,
  ChartTooltip,
  chartActiveDot,
  chartAxisProps,
  chartColor,
  chartCursorBar,
  chartCursorLine,
  chartGridProps,
  chartTooltipMotion,
  formatNaira,
  formatNairaCompact,
  nairaAxisFormatter,
  useChartMotion,
} from "@/components/charts/chartKit";
import { APPLE_FONT } from "@/lib/appleLayout";
import { cn } from "@/lib/utils";
import { getDashboardDataSource, setDashboardDataSource, type DashboardDataSource } from "@/lib/dataSource";

/* eslint-disable @typescript-eslint/no-explicit-any */
interface OrganizationDetails {
  organization: any;
  plans: any[];
  subscribers: any[];
  live_subscribers: any[];
  live_transactions: any[];
  payout_requests: any[];
  deletion_requests: any[];
}

interface Analytics {
  total_revenue: number;
  recurring_revenue: number;
  platform_fee: number;
  transaction_count: number;
  mrr: number;
  arr: number;
  active_subscribers: number;
  churned_subscribers: number;
  defaulted_subscribers: number;
  total_subscribers: number;
  churn_rate: number;
  arpu: number;
  revenue_by_plan: any[];
  monthly_revenue_trend: any[];
  subscriber_growth: any[];
  subscribers_by_plan: any[];
  plan_distribution: any[];
  defaulted_list: any[];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

type Tab = "analytics" | "plans" | "payments" | "subscribers" | "defaulters" | "payouts";

const SUBSCRIBER_PAGE = 25;

interface SubscriberRow {
  key: string;
  name: string;
  email: string;
  plan: string;
  status: string;
  amount: number;
  next: string | null;
}

export default function SuperAdminOrganization() {
  const { orgId } = useParams();
  const { hasPanelAccess, loading: authLoading, invokeSuperadmin, canAction } = useSuperadmin();
  const [platformKeyAction, setPlatformKeyAction] = useState<"assign" | "revoke" | null>(null);
  const [details, setDetails] = useState<OrganizationDetails | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [apiKeysDialogOpen, setApiKeysDialogOpen] = useState(false);
  const [publicKey, setPublicKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [dataSource, setDataSource] = useState<DashboardDataSource>(getDashboardDataSource());
  const [tab, setTab] = useState<Tab>("analytics");
  const [subQuery, setSubQuery] = useState("");
  const [subPage, setSubPage] = useState(1);
  const [payments, setPayments] = useState<OrgPaymentsData | null>(null);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [paymentsFailed, setPaymentsFailed] = useState(false);
  const motion = useChartMotion();
  const motionLate = useChartMotion(120);

  useEffect(() => {
    setDashboardDataSource(dataSource);
  }, [dataSource]);

  // Separate from the main fetch so a problem here doesn't take down the whole page
  const fetchPayments = useCallback(async () => {
    setPaymentsLoading(true);
    setPaymentsFailed(false);
    try {
      setPayments(await invokeSuperadmin("get_organization_payments", { org_id: orgId }));
    } catch (error) {
      console.error("Error fetching standard payments:", error);
      setPaymentsFailed(true);
    } finally {
      setPaymentsLoading(false);
    }
  }, [invokeSuperadmin, orgId]);

  const fetchData = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setRefreshing(true);
      fetchPayments();
      try {
        const [detailsData, analyticsData] = await Promise.all([
          invokeSuperadmin("get_organization_details", { org_id: orgId, data_source: dataSource }),
          invokeSuperadmin("get_organization_analytics", { org_id: orgId, data_source: dataSource }),
        ]);
        setDetails(detailsData);
        setAnalytics(analyticsData);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (error: any) {
        console.error("Error fetching data:", error);
        toast.error(error.message || "Failed to fetch organization data");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [invokeSuperadmin, orgId, dataSource, fetchPayments],
  );

  useEffect(() => {
    if (hasPanelAccess && orgId) fetchData();
  }, [hasPanelAccess, orgId, fetchData]);

  // Keys are write-only: the form starts empty every time and existing keys are never loaded
  useEffect(() => {
    if (apiKeysDialogOpen) {
      setPublicKey("");
      setSecretKey("");
    }
  }, [apiKeysDialogOpen]);

  const subscriberRows: SubscriberRow[] = useMemo(() => {
    if (!details) return [];
    if ((details.live_subscribers || []).length > 0) {
      return details.live_subscribers.map((sub, index) => ({
        key: sub.subscription_code || String(index),
        name: `${sub.customer?.first_name || ""} ${sub.customer?.last_name || ""}`.trim(),
        email: sub.customer?.email || "",
        plan: sub.plan?.name || "—",
        status: sub.status || "",
        amount: (sub.amount || 0) / 100,
        next: sub.next_payment_date || null,
      }));
    }
    return details.subscribers.map((sub) => ({
      key: sub.id,
      name: sub.customer_name || "",
      email: sub.email || "",
      plan: sub.subscription_plans?.name || "—",
      status: sub.status || "",
      amount: sub.amount || 0,
      next: sub.next_payment_date || null,
    }));
  }, [details]);

  const filteredSubscribers = useMemo(() => {
    const q = subQuery.trim().toLowerCase();
    if (!q) return subscriberRows;
    return subscriberRows.filter((s) => `${s.name} ${s.email} ${s.plan}`.toLowerCase().includes(q));
  }, [subscriberRows, subQuery]);

  useEffect(() => setSubPage(1), [subQuery]);

  const handleUpdateKeys = async () => {
    setActionLoading(true);
    try {
      if (!publicKey || !secretKey) throw new Error("Both keys are required.");
      const result = await invokeSuperadmin("update_api_keys", { org_id: orgId, public_key: publicKey.trim(), secret_key: secretKey.trim() });
      toast.success(`Keys saved · ending ${result.key_last4}`);
      setApiKeysDialogOpen(false);
      fetchData();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      setSecretKey("");
      toast.error(error.message || "Failed to update API keys");
    } finally {
      setActionLoading(false);
    }
  };

  const handlePlatformKey = async () => {
    if (!platformKeyAction) return;
    setActionLoading(true);
    try {
      const result = await invokeSuperadmin(platformKeyAction === "assign" ? "assign_platform_key" : "revoke_platform_key", { org_id: orgId });
      toast.success(
        platformKeyAction === "assign"
          ? "Platform key assigned. They can create plans and take payments."
          : result?.accepting_payments
            ? "Platform key revoked. Their own keys still work."
            : "Access revoked. Payments are locked until they add keys or you reassign.",
      );
      setPlatformKeyAction(null);
      setApiKeysDialogOpen(false);
      fetchData();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Couldn't change the platform key");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveCap = async (cap: number | null) => {
    try {
      const result = await invokeSuperadmin("set_processing_cap", { org_id: orgId, cap });
      toast.success(
        cap === null ? "Cap removed" : result?.paused ? `Cap set to ${naira(cap)}. Payments are paused.` : `Cap set to ${naira(cap)}`,
      );
      fetchData();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the cap");
      throw error;
    }
  };

  const handleSuspend = async (reason: string) => {
    setActionLoading(true);
    try {
      await invokeSuperadmin("suspend_organization", { org_id: orgId, reason });
      toast.success("Organization suspended");
      setSuspendDialogOpen(false);
      fetchData();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to suspend organization");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestore = async () => {
    setActionLoading(true);
    try {
      await invokeSuperadmin("restore_organization", { org_id: orgId });
      toast.success("Organization restored");
      fetchData();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to restore organization");
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkResolved = async (subscriberId: string) => {
    setResolvingId(subscriberId);
    try {
      await invokeSuperadmin("mark_payment_resolved", { subscriber_id: subscriberId });
      toast.success("Payment marked as resolved");
      fetchData();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to mark payment resolved");
    } finally {
      setResolvingId(null);
    }
  };

  if (authLoading || loading) {
    return <PremiumLoader fullScreen message="Loading organization..." variant="detail" />;
  }

  if (!details) {
    return (
      <AdminPage title="Organization" backTo="/superadmin/organizations">
        <Panel>
          <EmptyState icon={Building2} title="Organization not found" description="It may have been deleted, or the link is wrong." />
        </Panel>
      </AdminPage>
    );
  }

  const org = details.organization;
  const a = analytics;
  const revenueTrend = a?.monthly_revenue_trend || [];
  const revenueMax = Math.max(0, ...revenueTrend.map((d) => Number(d.revenue) || 0));
  const growth = a?.subscriber_growth || [];
  const byPlan = a?.subscribers_by_plan || [];
  const distribution = (a?.plan_distribution || []).map((p, i) => ({ ...p, color: chartColor(i) }));
  const distributionTotal = distribution.reduce((sum, p) => sum + (p.count || 0), 0);
  const defaulted = a?.defaulted_list || [];
  const subscriberCount = subscriberRows.length;

  const tabs: { value: Tab; label: string }[] = [
    { value: "analytics", label: "Analytics" },
    { value: "plans", label: `Plans ${details.plans.length}` },
    { value: "payments", label: payments ? `Payments ${payments.summary.links}` : "Payments" },
    { value: "subscribers", label: `Subscribers ${subscriberCount}` },
    { value: "defaulters", label: `Defaulters ${a?.defaulted_subscribers || 0}` },
    { value: "payouts", label: `Payouts ${details.payout_requests.length}` },
  ];

  const gateway = org.paystack_connected
    ? `${org.recurra_keys_managed ? "Keys set by Recurra" : "Own Paystack keys"} · ending ${org.paystack_key_last4 ?? "····"}`
    : org.uses_platform_key
      ? "Recurra platform key"
      : org.recurra_handling_request
        ? "Requested platform key · payments locked"
        : "Payments locked";
  const canManageKeys = canAction("update_api_keys") || canAction("assign_platform_key");
  // Revoke covers the platform key and keys Recurra entered; keys the org added stay
  const canRevoke = !!org.uses_platform_key || (!!org.recurra_keys_managed && !!org.paystack_connected);

  return (
    <AdminPage
      backTo="/superadmin/organizations"
      eyebrow={
        <span className="flex flex-wrap items-center gap-2">
          {org.is_suspended ? <StatusPill tone="critical">Suspended</StatusPill> : <StatusPill tone="positive">Active</StatusPill>}
          {org.processing_cap != null && (org.processed_volume ?? 0) >= Number(org.processing_cap) && <StatusPill tone="critical">Cap reached</StatusPill>}
          <span>{gateway}</span>
        </span>
      }
      title={org.org_name}
      description={
        <>
          {org.email}
          {org.created_at && <> · Joined {formatDate(org.created_at)}</>}
        </>
      }
      actions={
        <>
          <SegmentedControl<DashboardDataSource>
            label="Data source"
            value={dataSource}
            onChange={setDataSource}
            options={[
              { value: "paystack", label: <span className="flex items-center gap-1.5"><Cloud className="h-3 w-3" /> Paystack</span> },
              { value: "local", label: <span className="flex items-center gap-1.5"><Database className="h-3 w-3" /> Recurra</span> },
            ]}
          />
          <button onClick={() => fetchData(true)} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          </button>
          {canManageKeys && (
            <button
              onClick={() => setApiKeysDialogOpen(true)}
              className={cn(headerSecondaryButton, org.recurra_handling_request && !org.paystack_connected && !org.uses_platform_key && "text-blue-600")}
            >
              <Key className="h-3.5 w-3.5" /> Payment keys
            </button>
          )}
          <SuperAdminMessageDialog
            organization={{ id: org.id, org_name: org.org_name, email: org.email }}
            trigger={
              <button className={headerSecondaryButton}>
                <Mail className="h-3.5 w-3.5" /> Email
              </button>
            }
          />
          {org.is_suspended ? (
            <button onClick={handleRestore} disabled={actionLoading} className={headerPrimaryButton}>
              {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />} Restore
            </button>
          ) : (
            <button
              onClick={() => setSuspendDialogOpen(true)}
              disabled={actionLoading}
              className={cn(headerSecondaryButton, "text-red-600 dark:text-red-400")}
            >
              <Ban className="h-3.5 w-3.5" /> Suspend
            </button>
          )}
        </>
      }
    >
      {dataSource === "local" && (
        <p className="-mt-2 flex items-center gap-2 rounded-[12px] bg-amber-500/[0.08] px-3.5 py-2.5 text-[12px] text-amber-800 dark:text-amber-300">
          <Database className="h-3.5 w-3.5 shrink-0" />
          Showing Recurra's own records. Switch to Paystack for live figures.
        </p>
      )}

      {/* ── Headline figures ──────────────────────────────────── */}
      <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          icon={Wallet}
          tone="accent"
          label="Total revenue"
          value={<AnimatedNumber value={a?.total_revenue || 0} format={formatNairaCompact} />}
          detail={`${(a?.transaction_count || 0).toLocaleString()} transactions`}
        />
        <StatTile
          icon={TrendingUp}
          tone="accent"
          label="MRR"
          value={<AnimatedNumber value={a?.mrr || 0} format={formatNairaCompact} />}
          detail={`${formatNairaCompact(a?.arr || 0)} ARR`}
        />
        <StatTile
          icon={Users}
          tone="accent"
          label="Active subscribers"
          value={<AnimatedNumber value={a?.active_subscribers || 0} />}
          detail={`${(a?.total_subscribers || 0).toLocaleString()} all time`}
        />
        <StatTile
          icon={AlertTriangle}
          tone={(a?.defaulted_subscribers || 0) > 0 ? "critical" : "neutral"}
          label="Defaulted"
          value={<AnimatedNumber value={a?.defaulted_subscribers || 0} />}
          detail={`${a?.churn_rate || 0}% churn · ${a?.churned_subscribers || 0} left`}
          onClick={(a?.defaulted_subscribers || 0) > 0 ? () => setTab("defaulters") : undefined}
        />
      </section>

      <Panel>
        <dl className="grid grid-cols-2 gap-px bg-black/[0.05] sm:grid-cols-4 dark:bg-white/[0.06]">
          {[
            { label: "Platform fee owed", value: naira(a?.recurring_revenue) },
            { label: "Fee per transaction", value: naira(a?.platform_fee) },
            { label: "Revenue per subscriber", value: naira(a?.arpu) },
            { label: "Plans", value: `${details.plans.filter((p) => p.is_active).length} active` },
          ].map((item) => (
            <div key={item.label} className="bg-white px-4 py-3.5 sm:px-5 dark:bg-[#1c1c1e]">
              <dt className="truncate text-[12px] text-black/45 dark:text-white/40">{item.label}</dt>
              <dd className="mt-0.5 truncate text-[15px] font-semibold tracking-[-0.01em] text-black tabular-nums dark:text-white">{item.value}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <ProcessingCapPanel
        orgName={org.org_name}
        processed={Number(org.processed_volume) || 0}
        cap={org.processing_cap == null ? null : Number(org.processing_cap)}
        updatedAt={org.processing_cap_updated_at}
        canEdit={canAction("set_processing_cap")}
        onSave={handleSaveCap}
      />

      {/* ── Sections ──────────────────────────────────────────── */}
      <div className="-mx-4 overflow-x-auto px-4 scrollbar-hide sm:mx-0 sm:px-0">
        <SegmentedControl<Tab> label="Section" value={tab} onChange={setTab} options={tabs} className="[&_button]:px-3.5 [&_button]:py-1.5 [&_button]:text-[12px]" />
      </div>

      <div key={tab} className="animate-rise-in space-y-3">
        {tab === "analytics" && (
          <>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <Panel title="Revenue" subtitle="Monthly, last 12 months">
                <div className="h-[220px] px-1 pb-3 pt-3 sm:px-3">
                  {revenueMax > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenueTrend} margin={{ top: 8, right: 14, left: -4, bottom: 0 }}>
                        <defs>
                          <AreaGradient id="orgRevenue" color={CHART_PALETTE[0]} />
                        </defs>
                        <CartesianGrid {...chartGridProps} />
                        <XAxis dataKey="month" {...chartAxisProps} dy={6} minTickGap={12} tickFormatter={(v) => String(v).split(" ")[0]} />
                        <YAxis {...chartAxisProps} width={52} tickFormatter={nairaAxisFormatter(revenueMax)} />
                        <Tooltip {...chartTooltipMotion} cursor={chartCursorLine} content={<ChartTooltip valueFormatter={formatNaira} />} />
                        <Area type="monotone" dataKey="revenue" name="Revenue" stroke={CHART_PALETTE[0]} fill="url(#orgRevenue)" strokeWidth={2} activeDot={chartActiveDot(CHART_PALETTE[0])} {...motion} />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <ChartEmpty message="No revenue yet" />
                  )}
                </div>
              </Panel>

              <Panel title="New subscribers" subtitle="Sign-ups per month">
                <div className="h-[220px] px-1 pb-3 pt-3 sm:px-3">
                  {growth.some((g) => g.subscribers > 0) ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={growth} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                        <CartesianGrid {...chartGridProps} />
                        <XAxis dataKey="month" {...chartAxisProps} dy={6} minTickGap={8} tickFormatter={(v) => String(v).split(" ")[0]} />
                        <YAxis {...chartAxisProps} allowDecimals={false} width={34} />
                        <Tooltip {...chartTooltipMotion} cursor={chartCursorBar} content={<ChartTooltip valueFormatter={(v) => `${Math.round(v)} new`} />} />
                        <Bar dataKey="subscribers" name="New subscribers" fill={CHART_PALETTE[0]} radius={[4, 4, 0, 0]} maxBarSize={24} {...motionLate} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <ChartEmpty message="No sign-ups yet" />
                  )}
                </div>
              </Panel>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <Panel
                title="Subscribers by plan"
                actions={
                  <div className="flex items-center gap-3 text-[11px] text-black/50 dark:text-white/45">
                    {[
                      { label: "Active", color: CHART_PALETTE[0] },
                      { label: "Defaulted", color: CHART_PALETTE[7] },
                      { label: "Churned", color: CHART_OTHER },
                    ].map((s) => (
                      <span key={s.label} className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} /> {s.label}
                      </span>
                    ))}
                  </div>
                }
              >
                <div className="h-[230px] px-1 pb-3 pt-3 sm:px-3">
                  {byPlan.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={byPlan} margin={{ top: 8, right: 12, left: -16, bottom: 0 }} barGap={2}>
                        <CartesianGrid {...chartGridProps} />
                        <XAxis dataKey="name" {...chartAxisProps} dy={6} interval={0} tickFormatter={(v) => (String(v).length > 12 ? `${String(v).slice(0, 11)}…` : v)} />
                        <YAxis {...chartAxisProps} allowDecimals={false} width={34} />
                        <Tooltip {...chartTooltipMotion} cursor={chartCursorBar} content={<ChartTooltip />} />
                        <Bar dataKey="active" name="Active" fill={CHART_PALETTE[0]} radius={[4, 4, 0, 0]} maxBarSize={20} {...motion} />
                        <Bar dataKey="defaulted" name="Defaulted" fill={CHART_PALETTE[7]} radius={[4, 4, 0, 0]} maxBarSize={20} {...motion} />
                        <Bar dataKey="churned" name="Churned" fill={CHART_OTHER} radius={[4, 4, 0, 0]} maxBarSize={20} {...motion} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <ChartEmpty message="No plans with subscribers" />
                  )}
                </div>
              </Panel>

              <Panel title="Plan split" subtitle="Active subscribers by plan">
                {distribution.length === 0 ? (
                  <div className="h-[230px]">
                    <ChartEmpty message="No active subscribers yet" />
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-4 px-4 pb-4 pt-2 sm:flex-row sm:px-5">
                    <div className="relative h-[170px] w-[170px] shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={distribution}
                            dataKey="count"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={56}
                            outerRadius={80}
                            startAngle={90}
                            endAngle={-270}
                            stroke="#fff"
                            strokeWidth={2}
                            cornerRadius={4}
                            {...motion}
                          >
                            {distribution.map((p) => (
                              <Cell key={p.name} fill={p.color} />
                            ))}
                          </Pie>
                          <Tooltip {...chartTooltipMotion} content={<ChartTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[20px] font-semibold tracking-[-0.02em] text-black tabular-nums dark:text-white">{distributionTotal}</span>
                        <span className="text-[11px] text-black/40 dark:text-white/40">Subscribers</span>
                      </div>
                    </div>
                    <ul className="w-full min-w-0 flex-1 space-y-1">
                      {distribution.map((p) => (
                        <li key={p.name} className="flex items-center justify-between gap-3 px-1 py-1 text-[12px]">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                            <span className="truncate text-black/70 dark:text-white/65">{p.name}</span>
                          </span>
                          <span className="shrink-0 tabular-nums">
                            <span className="font-semibold text-black dark:text-white">{p.count}</span>
                            <span className="ml-1.5 text-black/35 dark:text-white/35">{p.percentage ?? Math.round(((p.count || 0) / (distributionTotal || 1)) * 100)}%</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Panel>
            </div>

            <Panel title="Revenue by plan" divided>
              {(a?.revenue_by_plan || []).length === 0 ? (
                <EmptyState icon={CreditCard} title="No revenue yet" description="Plan revenue appears once subscribers have paid." className="py-10" />
              ) : (
                <ul className={listDivider}>
                  {(a?.revenue_by_plan || []).map((plan) => (
                    <li key={plan.name} className="flex items-center gap-4 px-4 py-3 sm:px-5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-black dark:text-white">{plan.name}</p>
                        <p className="text-[12px] text-black/45 tabular-nums dark:text-white/40">
                          {plan.active_subscribers} active · {naira(plan.platform_fee)} fee
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-[13px] font-semibold text-black dark:text-white">{naira(plan.net_revenue)}</p>
                        <p className="text-[11px] text-black/40 dark:text-white/40">of {naira(plan.revenue)} gross</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </>
        )}

        {tab === "plans" && (
          <Panel>
            {details.plans.length === 0 ? (
              <EmptyState icon={CreditCard} title="No plans" description="This organisation hasn't created a plan yet." />
            ) : (
              <ul className={listDivider}>
                {details.plans.map((plan) => (
                  <li key={plan.id} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-black dark:text-white">{plan.name}</p>
                      <p className="truncate font-mono text-[11px] text-black/40 dark:text-white/35">{plan.paystack_plan_code || "No Paystack code"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[14px] font-semibold text-black tabular-nums dark:text-white">{naira(plan.price)}</p>
                      <p className="text-[11px] capitalize text-black/40 dark:text-white/40">{plan.interval}</p>
                    </div>
                    <StatusPill tone={plan.is_active ? "positive" : "neutral"} className="hidden sm:inline-flex">
                      {plan.is_active ? "Active" : "Inactive"}
                    </StatusPill>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {tab === "payments" && <OrgPaymentsTab data={payments} loading={paymentsLoading} failed={paymentsFailed} onRetry={fetchPayments} />}

        {tab === "subscribers" && (
          <Panel>
            <div className="border-b border-black/[0.05] px-4 py-3 sm:px-5 dark:border-white/[0.06]">
              <SearchField value={subQuery} onChange={setSubQuery} placeholder="Name, email or plan" className="sm:max-w-xs" />
            </div>
            {filteredSubscribers.length === 0 ? (
              <EmptyState icon={Users} title={subQuery ? "No matches" : "No subscribers"} description={subQuery ? "Nobody fits this search." : "Subscribers appear here when someone joins a plan."} />
            ) : (
              <>
                <ul className={listDivider}>
                  {filteredSubscribers.slice((subPage - 1) * SUBSCRIBER_PAGE, subPage * SUBSCRIBER_PAGE).map((sub) => (
                    <li key={sub.key} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                      <Initials name={sub.name || sub.email} className="h-8 w-8 text-[11px]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-black dark:text-white">{sub.name || sub.email || "—"}</p>
                        <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                          {sub.name ? `${sub.email} · ` : ""}
                          {sub.plan}
                        </p>
                      </div>
                      <div className="hidden text-right sm:block">
                        <p className="text-[13px] font-semibold text-black tabular-nums dark:text-white">{naira(sub.amount)}</p>
                        <p className="text-[11px] text-black/40 dark:text-white/40">{sub.next ? `Next ${formatDate(sub.next)}` : "No renewal"}</p>
                      </div>
                      <StatusPill tone={sub.status === "attention" ? "critical" : toneForStatus(sub.status)}>{titleCase(sub.status || "unknown")}</StatusPill>
                    </li>
                  ))}
                </ul>
                <Pager
                  page={subPage}
                  pageCount={Math.ceil(filteredSubscribers.length / SUBSCRIBER_PAGE)}
                  onPage={setSubPage}
                  total={filteredSubscribers.length}
                  pageSize={SUBSCRIBER_PAGE}
                />
              </>
            )}
          </Panel>
        )}

        {tab === "defaulters" && (
          <Panel>
            {defaulted.length === 0 ? (
              <EmptyState icon={CheckCircle2} tone="positive" title="No defaulters" description="Every subscriber is up to date with their payments." />
            ) : (
              <ul className={listDivider}>
                {defaulted.map((d, index) => {
                  const resolvable = d.id && !String(d.id).startsWith("SUB_");
                  return (
                    <li key={d.id || index} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:flex-nowrap sm:px-5">
                      <Initials name={d.customer_name || d.email} className="h-8 w-8 text-[11px]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-black dark:text-white">{d.customer_name || d.email}</p>
                        <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                          {d.plan} · {d.date ? formatDate(d.date) : "—"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[13px] font-semibold text-black tabular-nums dark:text-white">{naira(d.amount)}</p>
                        <p className="max-w-[180px] truncate text-[11px] text-red-500">{d.reason}</p>
                      </div>
                      {resolvable && (
                        <button onClick={() => handleMarkResolved(d.id)} disabled={resolvingId === d.id} className={cn(rowSecondaryButton, "ml-auto sm:ml-0")}>
                          {resolvingId === d.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
                          Resolve
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        )}

        {tab === "payouts" && (
          <Panel>
            {details.payout_requests.length === 0 ? (
              <EmptyState icon={Wallet} title="No payouts" description="Payout requests from this organisation will appear here." />
            ) : (
              <ul className={listDivider}>
                {details.payout_requests.map((payout) => (
                  <li key={payout.id} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold tracking-[-0.01em] text-black tabular-nums dark:text-white">{naira(payout.amount)}</p>
                      <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                        Requested {formatDateTime(payout.requested_at)}
                        {payout.processed_at && ` · processed ${formatDate(payout.processed_at)}`}
                      </p>
                      {payout.notes && <p className="mt-0.5 truncate text-[12px] text-black/55 dark:text-white/50">{payout.notes}</p>}
                    </div>
                    <StatusPill tone={payout.status === "approved" ? "info" : toneForStatus(payout.status)}>{titleCase(payout.status)}</StatusPill>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>

      {/* ── Dialogs ───────────────────────────────────────────── */}
      <Dialog open={apiKeysDialogOpen} onOpenChange={(open) => !actionLoading && setApiKeysDialogOpen(open)}>
        <DialogContent sheetOnMobile className="sm:max-w-[440px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
          <DialogTitle className={sheetTitleClass}>Payment keys</DialogTitle>
          <DialogDescription className={sheetDescriptionClass}>
            {org.org_name} can create plans and take payments only with its own Paystack keys or Recurra's platform key. Saved keys are encrypted and can't be viewed, only replaced.
          </DialogDescription>
          <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-black/[0.03] px-4 py-3 dark:bg-white/[0.05]">
            <Key className={cn("h-4 w-4 shrink-0", org.paystack_connected || org.uses_platform_key ? "text-accent" : "text-red-500")} />
            <p className="min-w-0 text-[13px] font-medium text-black dark:text-white">{gateway}</p>
          </div>
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleUpdateKeys();
            }}
          >
            <div className="space-y-1.5">
              <label htmlFor="org-public-key" className={sheetLabelClass}>
                Public key
              </label>
              <input id="org-public-key" placeholder="pk_live_…" value={publicKey} onChange={(e) => setPublicKey(e.target.value)} className={cn(sheetFieldClass, "font-mono")} autoComplete="off" spellCheck={false} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="org-secret-key" className={sheetLabelClass}>
                Secret key
              </label>
              <input id="org-secret-key" type="password" placeholder="sk_live_…" value={secretKey} onChange={(e) => setSecretKey(e.target.value)} className={cn(sheetFieldClass, "font-mono")} autoComplete="new-password" spellCheck={false} />
            </div>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
              <button type="button" onClick={() => setApiKeysDialogOpen(false)} className={cn(secondaryActionClass, "h-12 sm:flex-1")}>
                Cancel
              </button>
              <button type="submit" disabled={actionLoading || !publicKey || !secretKey} className={cn(primaryActionClass, "sm:flex-1")}>
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Key className="h-4 w-4" />}
                Save keys
              </button>
            </div>
          </form>
          {canAction("assign_platform_key") && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-black/[0.06] pt-4 dark:border-white/10">
              {!org.uses_platform_key && (
                <button type="button" onClick={() => setPlatformKeyAction("assign")} className="text-[13px] font-medium text-accent hover:underline">
                  {org.paystack_connected ? "Use Recurra's platform key instead" : "Assign Recurra's platform key"}
                </button>
              )}
              {canRevoke && (
                <button type="button" onClick={() => setPlatformKeyAction("revoke")} className="text-[13px] font-medium text-red-600 hover:underline dark:text-red-400">
                  {org.uses_platform_key ? "Revoke platform key" : "Revoke keys Recurra set"}
                </button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!platformKeyAction}
        onOpenChange={(open) => !open && setPlatformKeyAction(null)}
        title={platformKeyAction === "assign" ? `Assign the platform key to ${org.org_name}?` : `Revoke ${org.org_name}'s payment access?`}
        description={
          platformKeyAction === "assign"
            ? `${org.paystack_connected ? "Their own keys are deleted and t" : "T"}heir payments will go through Recurra's Paystack account.`
            : "They won't be able to create plans or payment links, and customers won't be able to pay, until they add their own keys or you assign the platform key again."
        }
        confirmLabel={platformKeyAction === "assign" ? "Assign" : "Revoke"}
        destructive={platformKeyAction === "revoke"}
        loading={actionLoading}
        onConfirm={handlePlatformKey}
      />

      <ReasonDialog
        open={suspendDialogOpen}
        onOpenChange={setSuspendDialogOpen}
        title={`Suspend ${org.org_name}?`}
        description="They lose access to the dashboard and can't take payments until restored."
        placeholder="Why is this organisation being suspended?"
        confirmLabel="Suspend"
        destructive
        loading={actionLoading}
        onConfirm={handleSuspend}
      />
    </AdminPage>
  );
}
