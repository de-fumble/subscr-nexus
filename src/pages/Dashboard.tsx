import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Wallet, Users, Filter, Edit2, ChevronRight, AlertTriangle, ArrowUpRight, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import * as XLSX from "xlsx";
import { SubscriberManagementDialog } from "@/components/SubscriberManagementDialog";
import { SidebarInset, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { PayoutRequestDialog } from "@/components/PayoutRequestDialog";
import { RefundRequestDialog } from "@/components/RefundRequestDialog";
import { FailedPaymentsDialog } from "@/components/FailedPaymentsDialog";
import { TransactionFilterDialog } from "@/components/TransactionFilterDialog";
import { useOrgRole } from "@/hooks/useOrgRole";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DashboardSkeleton } from "@/components/DashboardSkeleton";
import { usePersistedFlag } from "@/hooks/usePersistedFlag";
import { SetupProgressCard } from "@/components/SetupProgressCard";
import { NotificationIcon } from "@/components/NotificationIcon";
import { FloatingSupport } from "@/components/FloatingSupport";
import { FounderInsight } from "@/components/FounderInsight";
import { KYCApprovalModal } from "@/components/KYCApprovalModal";
import logoSvg from "@/assets/logo.svg";
import { getDashboardDataSource } from "@/lib/dataSource";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { OverviewHero } from "@/components/OverviewHero";
import { GuidedTour } from "@/components/tour/GuidedTour";
import { RECURRA_TOUR } from "@/components/tour/recurraTour";
import { TourCompleteDialog } from "@/components/tour/TourCompleteDialog";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  AreaGradient,
  CHART_OTHER,
  CHART_PALETTE,
  CHART_PRIMARY,
  ChartEmpty,
  ChartTooltip,
  DonutActiveShape,
  chartActiveDot,
  chartAxisProps,
  chartCursorLine,
  chartGridProps,
  chartTooltipMotion,
  formatNaira,
  formatNairaCompact,
  nairaAxisFormatter,
  useChartMotion,
} from "@/components/charts/chartKit";

const APPLE_FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', system-ui, sans-serif";

const CHART_PERIODS = [
  { value: "7D", label: "7D" },
  { value: "30D", label: "30D" },
  { value: "90D", label: "90D" },
] as const;

type ExportResponse = Awaited<ReturnType<typeof supabase.functions.invoke>>;

/**
 * The merged transaction feed (Paystack + local) is needed by the revenue card, the
 * collections chart and the recent list. They share one in-flight request instead of
 * firing three, and switching chart periods reuses it for half a minute.
 * A full dashboard refresh clears it (see fetchDashboardData).
 */
const exportFeedCache = new Map<string, { at: number; request: Promise<ExportResponse> }>();

function fetchExportFeed(orgId: string, dataSource: "local" | "paystack"): Promise<ExportResponse> {
  const key = `${orgId}:${dataSource}`;
  const cached = exportFeedCache.get(key);
  if (cached && Date.now() - cached.at < 30_000) return cached.request;

  const request = supabase.functions
    .invoke("fetch-paystack-analytics", { body: { action: "export_transactions", orgId, dataSource } })
    .then((response) => {
      if (response.error) exportFeedCache.delete(key);
      return response;
    });
  exportFeedCache.set(key, { at: Date.now(), request });
  return request;
}
interface Organization {
  id: string;
  org_name: string;
  email: string;
  account_number?: string;
  account_name?: string;
  bank_name?: string;
  logo_url?: string | null;
  kyc_verified?: boolean;
  kyc_submitted_at?: string | null;
  paystack_connected?: boolean | null;
  paystack_public_key?: string | null;
  recurra_handling_request?: boolean | null;
  recurra_keys_managed?: boolean | null;
  uses_platform_key?: boolean | null;
}
interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  interval: string;
  subscriber_count?: number;
}
interface RecentTransaction {
  id: string;
  reference: string;
  payer_name: string;
  plan_name: string;
  amount: number;
  status: string;
  paid_at: string;
  type: 'subscription' | 'one-time';
}
interface RevenueByPlan {
  name: string;
  value: number;
  color: string;
}
const DashboardHeader = ({
  orgName,
  orgId
}: {
  orgName?: string;
  orgId?: string;
}) => {
  const {
    state
  } = useSidebar();
  const isCollapsed = state === "collapsed";
  return <header className="sticky top-0 z-10 flex h-14 w-full shrink-0 items-center gap-2 sm:gap-3 border-b border-black/5 bg-[#f5f5f7]/80 backdrop-blur-xl backdrop-saturate-150 px-3 sm:px-4" style={{ fontFamily: APPLE_FONT }}>
    <SidebarTrigger className="opacity-50 hover:opacity-100 transition-opacity shrink-0" />
    <div className="flex-1 flex items-center gap-2 sm:gap-3 min-w-0">
      <h1 className="text-[15px] font-semibold text-black tracking-[-0.01em] truncate">
        {isCollapsed ? orgName || "Dashboard" : "Dashboard"}
      </h1>
    </div>
    <div className="flex items-center gap-3 pr-1 sm:pr-0">
      {orgId && <div className="shrink-0 relative z-50 flex items-center"><NotificationIcon orgId={orgId} /></div>}
      <div className="md:hidden shrink-0 flex items-center justify-center">
        <img
          src={logoSvg}
          alt="Recurra Logo"
          className="h-7 w-7 sm:h-8 sm:w-8 object-contain rounded-full shadow-sm border border-border/50"
        />
      </div>
    </div>
  </header>;
};

// Circular progress indicator component
const CircularProgress = ({
  percentage,
  color
}: {
  percentage: number;
  color: string;
}) => {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - percentage / 100 * circumference;
  return <svg width="60" height="60" viewBox="0 0 60 60" className="transform -rotate-90">
    <circle cx="30" cy="30" r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth="4" />
    <circle cx="30" cy="30" r={radius} fill="none" stroke={color} strokeWidth="4" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} strokeLinecap="round" className="transition-all duration-500" />
  </svg>;
};

// Mini pie chart for failed payments breakdown
const MiniPieChart = ({
  data
}: {
  data: {
    name: string;
    value: number;
    color: string;
  }[];
}) => {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (total === 0) return null;
  return <div className="relative h-14 w-14">
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} cx="50%" cy="50%" innerRadius={15} outerRadius={25} paddingAngle={2} dataKey="value">
          {data.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  </div>;
};
const Dashboard = () => {
  const navigate = useNavigate();
  const {
    canRequestPayout,
    canCreatePlans,
    canAccessSettings,
    canRequestLicense,
    role
  } = useOrgRole();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  // true only on first-ever login per user account
  const [tourOpen, setTourOpen] = useState(false);
  const [tourDoneOpen, setTourDoneOpen] = useState(false);
  const [stats, setStats] = useState({
    totalRevenue: 0,
    recurringRevenue: 0,
    activeSubscribers: 0,
    totalSubscribers: 0,
    totalFailedPayments: 0,
    abandonedCheckouts: 0,
    failedPayments: 0
  });
  const [chartData, setChartData] = useState<Array<{
    plan: string;
    revenue: number;
  }>>([]);
  const [failedPaymentsData, setFailedPaymentsData] = useState<Array<{
    name: string;
    value: number;
  }>>([]);
  const [showSubscriberDialog, setShowSubscriberDialog] = useState(false);
  const [showPayoutDialog, setShowPayoutDialog] = useState(false);
  const [showRefundDialog, setShowRefundDialog] = useState(false);
  const [availableBalance, setAvailableBalance] = useState(0);
  const [pendingPayouts, setPendingPayouts] = useState(0);
  const [totalPaidOut, setTotalPaidOut] = useState(0);
  const [currentLicense, setCurrentLicense] = useState<any>(null);
  const [chartPeriod, setChartPeriod] = useState<'7D' | '30D' | '90D'>('7D');
  const [recentTransactions, setRecentTransactions] = useState<RecentTransaction[]>([]);
  const [revenueByPlan, setRevenueByPlan] = useState<RevenueByPlan[]>([]);
  const [timeSeriesData, setTimeSeriesData] = useState<Array<{
    date: string;
    value: number;
  }>>([]);
  const [editTotalDialog, setEditTotalDialog] = useState(false);
  const [newTotalSubscribers, setNewTotalSubscribers] = useState("");
  const [exportingRevenue, setExportingRevenue] = useState(false);
  const [showRevenueDetailsDialog, setShowRevenueDetailsDialog] = useState(false);
  const [showTransactionFilterDialog, setShowTransactionFilterDialog] = useState(false);
  // Remembered on this device until the user shows the figures again
  const [hideValues, setHideValues] = usePersistedFlag("recurra_hide_figures_org", false);
  const [kycApprovalNotification, setKycApprovalNotification] = useState<string | null>(null);
  // Assigned by plan (entity), so a plan keeps its colour however the list is sorted
  const CHART_COLORS: readonly string[] = CHART_PALETTE;
  const [activePlanIndex, setActivePlanIndex] = useState<number | undefined>(undefined);
  const chartMotion = useChartMotion();
  const donutMotion = useChartMotion(150);
  const failedPaymentsPieData = [{
    name: 'Abandoned',
    value: stats.abandonedCheckouts,
    color: 'hsl(45, 93%, 47%)'
  }, {
    name: 'Failed',
    value: stats.failedPayments,
    color: 'hsl(0, 84%, 60%)'
  }];
  useEffect(() => {
    fetchDashboardData();
    const channel = supabase.channel('dashboard-subscribers').on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'subscribers'
    }, () => {
      fetchDashboardData();
    }).subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);
  useEffect(() => {
    if (organization) {
      fetchTimeSeriesData();
      checkKYCApproval();
    }
  }, [organization, chartPeriod]);

  const checkKYCApproval = async () => {
    if (!organization) return;
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("id")
        .eq("org_id", organization.id)
        .eq("type", "kyc_approval")
        .eq("is_read", false)
        .maybeSingle();

      if (!error && data) {
        console.log("Found KYC approval notification:", data.id);
        setKycApprovalNotification(data.id);
      } else if (error) {
        console.error("Error checking KYC approval notification:", error);
      } else {
        console.log("No unread KYC approval notification found for org:", organization.id);
      }
    } catch (err) {
      console.error("Error checking KYC approval notification:", err);
    }
  };
  const fetchTimeSeriesData = async () => {
    if (!organization) return;
    const now = new Date();
    let startDate = new Date();
    if (chartPeriod === '7D') {
      startDate.setDate(now.getDate() - 7);
    } else if (chartPeriod === '30D') {
      startDate.setDate(now.getDate() - 30);
    } else {
      startDate.setDate(now.getDate() - 90);
    }

    const { data, error } = await fetchExportFeed(organization.id, getDashboardDataSource());
    if (error) return;

    const allTransactions = (Array.isArray((data as any)?.transactions) ? (data as any).transactions : [])
      // Net of refunds, like the revenue card
      .map((t: any) => ({ amount: (Number(t.amount) || 0) - (Number(t.refunded_amount) || 0), paid_at: t.paid_at || t.created_at }))
      .filter((t: any) => t.paid_at && new Date(t.paid_at) >= startDate);

    const grouped: Record<string, number> = {};
    allTransactions.forEach(txn => {
      const date = new Date(txn.paid_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      grouped[date] = (grouped[date] || 0) + txn.amount;
    });

    // Fill in missing dates
    const result: Array<{ date: string; value: number; }> = [];
    const current = new Date(startDate);

    while (current <= now) {
      const dateKey = current.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      result.push({
        date: dateKey,
        value: grouped[dateKey] || 0
      });
      current.setDate(current.getDate() + 1);
    }

    setTimeSeriesData(result);
  };
  const fetchDashboardData = async () => {
    // A full refresh (first load, realtime change, after an action) always gets fresh figures
    exportFeedCache.clear();
    try {
      const {
        data: { user }
      } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }
      setUserEmail(user.email);

      let orgData = null;
      const {
        data: ownedOrg,
        error: ownedOrgError
      } = await supabase.from("organizations").select("*").eq("user_id", user.id).maybeSingle();

      if (ownedOrgError) {
        console.error("Error fetching owned org:", ownedOrgError);
      }

      if (ownedOrg) {
        orgData = ownedOrg;
      } else {
        const {
          data: membership
        } = await supabase.from("organization_members").select("org_id").eq("user_id", user.id).maybeSingle();
        if (membership) {
          const {
            data: staffOrg,
            error: staffOrgError
          } = await supabase.from("organizations").select("*").eq("id", membership.org_id).maybeSingle();
          if (staffOrgError) {
            console.error("Error fetching staff org:", staffOrgError);
          }
          orgData = staffOrg;
        }
      }
      if (!orgData) {
        // Before erroring out, check if this user is a superadmin —
        // they don't have an org and should go to /superadmin, not /auth.
        const [{ data: roleData }, { data: deptData }] = await Promise.all([
          supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", user.id)
            .eq("role", "superadmin")
            .maybeSingle(),
          supabase
            .from("superadmin_role_assignments")
            .select("department")
            .eq("user_id", user.id)
            .limit(1),
        ]);

        if (roleData || (deptData && deptData.length > 0)) {
          navigate("/superadmin", { replace: true });
          return;
        }

        console.error("No organization found for user");
        toast.error("No organization found. Please contact support.");
        navigate("/auth");
        return;
      }

      const hasPaymentProvider = !!orgData.paystack_connected || !!orgData.uses_platform_key;
      let hasPlans = false;

      const { count: planCount } = await supabase
        .from("subscription_plans")
        .select("*", { count: "exact", head: true })
        .eq("org_id", orgData.id)
        .eq("is_active", true);

      if (planCount && planCount > 0) {
        hasPlans = true;
      }

      // Redirect to setup only if neither payment method is configured AND
      // no plans exist. recurra_handling_request=true counts as configured.
      // The sessionStorage flag prevents re-entrance loops during the same session.
      if (!hasPaymentProvider && !hasPlans && sessionStorage.getItem("setup_redirect_done") !== "true") {
        sessionStorage.setItem("setup_redirect_done", "true");
        navigate("/dashboard/setup", { replace: true });
        return;
      }

      setOrganization(orgData);

      // PARALLEL FETCH PHASE 1: Fetch Plans, Subscribers, Overviews, and Wallet Info simultaneously
      const [
        { data: plansData },
        { data: subscribersData },
        { data: otpPaymentsData },
        { data: payoutData },
        { data: licenseData },
      ] = await Promise.all([
        supabase.from("subscription_plans").select("id, name, price, interval").eq("org_id", orgData.id).eq("is_active", true),
        supabase.from("subscribers").select("id, status, plan_id, subscription_plans!inner(org_id)").eq("subscription_plans.org_id", orgData.id),
        supabase.from("one_time_payments").select("id").eq("org_id", orgData.id),
        supabase.from("payout_requests").select("amount, status").eq("org_id", orgData.id),
        supabase.from("licenses").select("*").eq("org_id", orgData.id).eq("status", "active").order("expires_at", { ascending: false }).limit(1).maybeSingle()
      ]);

      const plans = plansData || [];
      const subscribers = subscribersData || [];
      const otpPayments = otpPaymentsData || [];

      // Process Subscriber Counts Locally (0 ms)
      const totalSubsCount = subscribers.length;
      let totalActiveSubscribers = 0;

      const plansWithCounts = plans.map(plan => {
        const count = subscribers.filter(s => s.plan_id === plan.id && s.status === 'active').length;
        totalActiveSubscribers += count;
        return { ...plan, subscriber_count: count };
      });
      setPlans(plansWithCounts);

      // Extract IDs for next Parallel Fetch Phase
      const activeSubscriberIds = subscribers.filter(s => s.status === 'active').map(s => s.id);
      const otpPaymentIds = otpPayments.map(p => p.id);

      // PARALLEL FETCH PHASE 2: Transactions
      // If we have subscribers or standard payments, fetch their transactions simultaneously
      const [
        { data: subscriptionTxns },
        { data: otpTxns }
      ] = await Promise.all([
        activeSubscriberIds.length > 0
          ? supabase.from("transactions").select("amount, subscriber_id").in("subscriber_id", activeSubscriberIds).eq("status", "success")
          : Promise.resolve({ data: [] }),
        otpPaymentIds.length > 0
          ? supabase.from("one_time_payment_transactions").select("amount").in("payment_id", otpPaymentIds)
          : Promise.resolve({ data: [] })
      ]);

      // Calculate Revenue Locally (0 ms)
      const revenueData: RevenueByPlan[] = [];
      let totalRevenueAmount = 0;

      for (let i = 0; i < plans.length; i++) {
        const plan = plans[i];
        const planSubIds = subscribers.filter(s => s.plan_id === plan.id && s.status === 'active').map(s => s.id);

        let planRevenue = 0;
        if (subscriptionTxns && subscriptionTxns.length > 0) {
          const planTxns = subscriptionTxns.filter(t => planSubIds.includes(t.subscriber_id));
          planRevenue = planTxns.reduce((sum, t) => sum + Number(t.amount) / 100, 0);
        }

        if (planRevenue > 0) {
          revenueData.push({
            name: plan.name,
            value: planRevenue,
            color: CHART_COLORS[i % CHART_COLORS.length]
          });
          totalRevenueAmount += planRevenue;
        }
      }

      // Add Standard Payments Revenue
      const otpRevenue = otpTxns?.reduce((sum, t) => sum + Number(t.amount), 0) || 0;
      if (otpRevenue > 0) {
        revenueData.push({
          name: 'Standard Payments',
          value: otpRevenue,
          color: CHART_COLORS[revenueData.length % CHART_COLORS.length]
        });
        totalRevenueAmount += otpRevenue;
      }
      setRevenueByPlan(revenueData);

      // Set Payouts & Balance Info Locally
      if (payoutData) {
        const pending = payoutData.filter(p => p.status === "pending" || p.status === "approved").reduce((sum, p) => sum + p.amount, 0);
        const paidOut = payoutData.filter(p => p.status === "completed").reduce((sum, p) => sum + p.amount, 0);
        setPendingPayouts(pending);
        setTotalPaidOut(paidOut);
      }
      setCurrentLicense(licenseData);

      // Set local fast state — but keep splash visible until Paystack analytics resolves
      setStats(prev => ({
        ...prev,
        totalRevenue: totalRevenueAmount,
        activeSubscribers: totalActiveSubscribers,
        totalSubscribers: totalSubsCount,
      }));

      const dataSource = getDashboardDataSource();

      // Await analytics so the splash stays up until revenue is final
      await fetchPaystackAnalyticsQuietly(orgData.id, totalRevenueAmount, totalActiveSubscribers, totalSubsCount, dataSource);

      // Fetch Recent Transactions quietly (non-blocking, does not affect splash)
      fetchRecentTransactions(orgData.id, dataSource);

    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to load dashboard");
      setLoading(false);
    } finally {
      // Guarantee splash always closes, even if fetchPaystackAnalyticsQuietly throws
      setLoading(false);
    }
  };

  const fetchPaystackAnalyticsQuietly = async (
    orgId: string,
    baseRevenue: number,
    baseActiveSubs: number,
    baseTotalSubs: number,
    dataSource: "local" | "paystack"
  ) => {
    try {
      // The backend works out revenue once (payments merged and de-duplicated, minus this
      // org's own refunds) and every screen shows that same figure.
      const { data: exportData, error: exportError } = await fetchExportFeed(orgId, dataSource);
      const revenueSummary = !exportError ? (exportData as any)?.summary : null;
      const exportTotalRevenue: number | null = revenueSummary ? Number(revenueSummary.net) || 0 : null;
      const exportRevenueByPlan: RevenueByPlan[] = (revenueSummary?.byPlan || []).map((p: any, index: number) => ({
        name: p.plan,
        value: Number(p.net) || 0,
        color: CHART_COLORS[index % CHART_COLORS.length],
      }));

      const { data: analyticsData, error: analyticsError } = await supabase.functions.invoke("fetch-paystack-analytics", {
        body: { orgId, dataSource },
      });

      if (!analyticsError && analyticsData) {
        console.log("Paystack analytics load complete — updating overview stats.");
        const failedData = analyticsData.failedPaymentsData || [];
        const abandonedCount = failedData.find((d: any) => d.name === 'Abandoned Checkout')?.value || 0;
        const failedCount = failedData.find((d: any) => d.name === 'Failed Payments')?.value || 0;

        setFailedPaymentsData(failedData);

        if (revenueSummary) {
          setRevenueByPlan(exportRevenueByPlan);
        } else {
          const paystackChartData = analyticsData.chartData || [];
          if (paystackChartData.length > 0) {
            const revenueData: RevenueByPlan[] = paystackChartData.map((item: any, index: number) => ({
              name: item.plan,
              value: item.revenue,
              color: CHART_COLORS[index % CHART_COLORS.length]
            }));
            setRevenueByPlan(revenueData);
          }
        }

        // The collections chart is owned by fetchTimeSeriesData (daily, for the selected
        // period). The monthly revenueTrend used to overwrite it here, so the chart showed
        // 12 months while "7D" was selected.

        // Stats are now final — splash will close immediately after this
        setStats({
          totalRevenue: exportTotalRevenue ?? analyticsData.totalRevenue ?? baseRevenue,
          recurringRevenue: analyticsData.recurringRevenue || 0,
          activeSubscribers: analyticsData.activeSubscribers || baseActiveSubs,
          totalSubscribers: baseTotalSubs,
          totalFailedPayments: abandonedCount + failedCount,
          abandonedCheckouts: abandonedCount,
          failedPayments: failedCount
        });
      }
    } catch (e) {
      console.error("Paystack analytics fetch failed — showing with local data:", e);
    } finally {
      // Always release the splash regardless of success or failure
      setLoading(false);
    }
  };

  const fetchRecentTransactions = async (orgId: string, dataSource: "local" | "paystack") => {
    try {
      // Calculate 48 hours ago
      const fortyEightHoursAgo = new Date();
      fortyEightHoursAgo.setHours(fortyEightHoursAgo.getHours() - 48);

      // Use backend function (Paystack + local DB merged) so this is truly "live" per org
      const { data, error } = await fetchExportFeed(orgId, dataSource);

      if (error) throw error;

      const raw = (data as any)?.transactions as any[] | undefined;
      const rows = Array.isArray(raw) ? raw : [];

      const mapped: RecentTransaction[] = rows
        .map((txn, index) => {
          const paidAt = txn.paid_at || txn.created_at;
          const dt = paidAt ? new Date(paidAt) : null;

          // Only last 48 hours
          if (!dt || dt < fortyEightHoursAgo) return null;

          const rawType = String(txn.type || "").toLowerCase();
          const type: RecentTransaction["type"] = rawType.includes("one") ? "one-time" : "subscription";

          return {
            id: String(txn.reference || txn.id || index),
            reference: String(txn.reference || "N/A").substring(0, 10),
            payer_name: txn.customer_name || "Unknown",
            plan_name: txn.plan_name || (type === "one-time" ? "One-Time Payment" : "Unknown Plan"),
            amount: Number(txn.amount) || 0,
            status: txn.status || "success",
            paid_at: paidAt || new Date().toISOString(),
            type,
          };
        })
        .filter(Boolean) as RecentTransaction[];

      // Sort by date and take top 10
      mapped.sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime());
      setRecentTransactions(mapped.slice(0, 10));
    } catch (error) {
      console.error("Error fetching recent transactions:", error);
      setRecentTransactions([]);
    }
  };
  const handleUpdateTotalSubscribers = async () => {
    const total = parseInt(newTotalSubscribers);
    if (isNaN(total) || total < 0) {
      toast.error("Please enter a valid number");
      return;
    }
    setStats(prev => ({
      ...prev,
      totalSubscribers: total
    }));
    setEditTotalDialog(false);
    setNewTotalSubscribers("");
    toast.success("Total subscribers updated");
  };
  const handleExportRevenue = async () => {
    if (!organization) {
      toast.error("Organization not found");
      return;
    }
    setExportingRevenue(true);
    try {
      const now = new Date();
      const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

      // Export window: last 12 months (including current month)
      const windowStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      const windowEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

      // Fetch transaction data from Paystack via backend function
      const {
        data: paystackData,
        error: paystackError
      } = await supabase.functions.invoke("fetch-paystack-analytics", {
        body: {
          orgId: organization.id,
          action: "export_transactions",
          dataSource: getDashboardDataSource()
        }
      });
      if (paystackError) {
        console.error("Paystack error:", paystackError);
        throw paystackError;
      }
      const allTransactions = paystackData?.transactions || [];
      console.log("Fetched transactions for export:", allTransactions.length);

      // Keep only transactions in the last 12 months window
      const windowTransactions = allTransactions.filter((txn: any) => {
        const txnDate = new Date(txn.paid_at || txn.created_at);
        return txnDate >= windowStart && txnDate < windowEnd;
      });

      // Group by month for summary
      const monthlyRevenue: {
        [key: string]: {
          month: string;
          gross: number;
          refunded: number;
          revenue: number;
          transactions: number;
        };
      } = {};

      // Initialize months for the last 12 months window
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        monthlyRevenue[key] = {
          month: `${monthNames[d.getMonth()]} ${d.getFullYear()}`,
          gross: 0,
          refunded: 0,
          revenue: 0,
          transactions: 0
        };
      }

      // Aggregate transactions by month
      windowTransactions.forEach((txn: any) => {
        const txnDate = new Date(txn.paid_at || txn.created_at);
        const key = `${txnDate.getFullYear()}-${String(txnDate.getMonth() + 1).padStart(2, "0")}`;
        if (monthlyRevenue[key]) {
          const refunded = Number(txn.refunded_amount) || 0;
          monthlyRevenue[key].gross += Number(txn.amount);
          monthlyRevenue[key].refunded += refunded;
          monthlyRevenue[key].revenue += Number(txn.amount) - refunded;
          monthlyRevenue[key].transactions += 1;
        }
      });

      // Create Excel workbook
      const wb = XLSX.utils.book_new();

      // Monthly Summary sheet
      const summaryData = Object.values(monthlyRevenue).map(m => ({
        Month: m.month,
        "Gross (₦)": m.gross,
        "Refunded (₦)": m.refunded,
        "Net Revenue (₦)": m.revenue,
        "Number of Transactions": m.transactions
      }));

      // Add totals row
      const totalGross = Object.values(monthlyRevenue).reduce((sum, m) => sum + m.gross, 0);
      const totalRefunded = Object.values(monthlyRevenue).reduce((sum, m) => sum + m.refunded, 0);
      const totalRevenue = Object.values(monthlyRevenue).reduce((sum, m) => sum + m.revenue, 0);
      const totalTransactions = Object.values(monthlyRevenue).reduce((sum, m) => sum + m.transactions, 0);
      summaryData.push({
        Month: "TOTAL",
        "Gross (₦)": totalGross,
        "Refunded (₦)": totalRefunded,
        "Net Revenue (₦)": totalRevenue,
        "Number of Transactions": totalTransactions
      });
      const summarySheet = XLSX.utils.json_to_sheet(summaryData);
      XLSX.utils.book_append_sheet(wb, summarySheet, "Monthly Summary");

      // Detailed Transactions sheet
      const detailedData = windowTransactions.map((txn: any) => {
        const dt = new Date(txn.paid_at || txn.created_at);
        return {
          Date: dt.toLocaleDateString(),
          Time: dt.toLocaleTimeString(),
          "Customer Name": txn.customer_name || "Unknown",
          Email: txn.email || "Unknown",
          Type: txn.type || "Subscription",
          "Plan/Payment Name": txn.plan_name || "Unknown",
          "Amount (₦)": Number(txn.amount),
          "Refunded (₦)": Number(txn.refunded_amount) || 0,
          Reference: txn.reference || "N/A",
          Status: txn.status || "success"
        };
      });
      if (detailedData.length === 0) {
        detailedData.push({
          Date: "No transactions found",
          Time: "",
          "Customer Name": "",
          Email: "",
          Type: "",
          "Plan/Payment Name": "",
          "Amount (₦)": "",
          Reference: "",
          Status: ""
        });
      }
      const detailedSheet = XLSX.utils.json_to_sheet(detailedData);
      XLSX.utils.book_append_sheet(wb, detailedSheet, "All Transactions");

      // Generate and download file
      const startLabel = `${monthNames[windowStart.getMonth()]}_${windowStart.getFullYear()}`;
      const endLabel = `${monthNames[now.getMonth()]}_${now.getFullYear()}`;
      const fileName = `${organization.org_name}_Revenue_Report_${startLabel}-to-${endLabel}.xlsx`;
      XLSX.writeFile(wb, fileName);
      toast.success("Revenue report exported successfully");
    } catch (error) {
      console.error("Error exporting revenue:", error);
    } finally {
      setExportingRevenue(false);
    }
  };
  if (loading) {
    return (
      <SidebarInset>
        <DashboardHeader orgName={organization?.org_name} orgId={organization?.id} />
        <DashboardSkeleton />
      </SidebarInset>
    );
  }

  // Revenue by plan, largest first. Colours stay with each plan; beyond three,
  // the rest fold into one neutral slice.
  const totalRevenueByPlan = revenueByPlan.reduce((sum, item) => sum + item.value, 0);
  const plansByRevenue = [...revenueByPlan].sort((a, b) => b.value - a.value);
  const otherPlans = plansByRevenue.slice(3);
  const donutData: RevenueByPlan[] =
    otherPlans.length > 0
      ? [
          ...plansByRevenue.slice(0, 3),
          { name: `${otherPlans.length} more`, value: otherPlans.reduce((sum, item) => sum + item.value, 0), color: CHART_OTHER },
        ]
      : plansByRevenue;
  const activePlan = activePlanIndex !== undefined ? donutData[activePlanIndex] : undefined;

  const collectionsMax = timeSeriesData.reduce((max, point) => Math.max(max, point.value), 0);
  const hasCollections = timeSeriesData.some((point) => point.value > 0);
  const periodDays = chartPeriod.replace("D", "");

  const money = hideValues ? () => "₦•••" : formatNaira;
  const moneyCompact = hideValues ? () => "₦•••" : formatNairaCompact;

  const panel = "bg-white dark:bg-[#1c1c1e] rounded-[16px] shadow-[0_1px_4px_rgba(0,0,0,0.06),0_0_0_0.5px_rgba(0,0,0,0.05)]";
  const pressablePanel =
    "group cursor-pointer outline-none transition-[box-shadow,transform] duration-300 ease-apple hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-8px_rgba(0,0,0,0.14),0_0_0_0.5px_rgba(0,0,0,0.06)] active:translate-y-0 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-accent/40 motion-reduce:hover:translate-y-0";
  const kpiValue = "text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] leading-none tabular-nums mb-1.5 truncate";
  const kpiLabel = "text-[11px] font-medium text-black/45 dark:text-white/40 uppercase tracking-[0.05em] mb-1 truncate";
  const ghostPill =
    "flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-[12px] font-medium text-black/45 dark:text-white/40 hover:text-black/70 hover:bg-black/5 dark:hover:bg-white/6 transition-colors active:scale-95";

  /** Card that behaves as a button for mouse, touch and keyboard */
  const pressable = (onActivate: () => void) => ({
    role: "button" as const,
    tabIndex: 0,
    // Dialogs opened from inside a card are portaled elsewhere in the DOM but still
    // bubble through React; only react to clicks that really happened in the card.
    onClick: (e: React.MouseEvent) => {
      if (!(e.currentTarget as Node).contains(e.target as Node)) return;
      onActivate();
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onActivate();
      }
    },
  });

  return (
    <SidebarInset className="flex-1">
      <DashboardHeader orgName={organization?.org_name} orgId={organization?.id} />
      <main className="flex-1 overflow-auto" style={{ fontFamily: APPLE_FONT }}>
        <div className="min-h-screen bg-[#f5f5f7] dark:bg-[#000]">
          <div className="content-reveal max-w-[1100px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16 space-y-7">

            {/* ── Brand hero: organisation and headline revenue ── */}
            <OverviewHero
              orgName={organization?.org_name}
              revenue={stats.totalRevenue}
              hideValues={hideValues}
              onToggleHide={() => setHideValues(!hideValues)}
              onExport={handleExportRevenue}
              exporting={exportingRevenue}
              onTour={() => setTourOpen(true)}
              onWhatsNew={() => toast.info("No new updates")}
            />

            {/* ── KPI Cards ───────────────────────────────────── */}
            <div data-tour="overview-kpis">
              <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/40 dark:text-white/35 px-1 mb-2">At a Glance</p>
              <div className="stagger-rows grid grid-cols-2 lg:grid-cols-3 gap-3">

                {/* Active Subscribers */}
                <div className={cn(panel, pressablePanel, "px-4 sm:px-5 py-4 min-w-0")} {...pressable(() => navigate("/dashboard/subscribers"))}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-7 h-7 rounded-[8px] bg-accent/10 flex items-center justify-center">
                      <Users className="w-3.5 h-3.5 text-accent" />
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-black/25 opacity-0 -translate-x-1 transition-[opacity,transform] duration-200 ease-apple group-hover:opacity-100 group-hover:translate-x-0" />
                  </div>
                  <p className={cn(kpiValue, "text-black dark:text-white")}>
                    {hideValues ? "•••" : <AnimatedNumber value={stats.activeSubscribers} />}
                  </p>
                  <p className={kpiLabel}>Active Subscriptions</p>
                  <div className="flex items-center gap-1 text-[11px] text-black/35 dark:text-white/25">
                    <span className="truncate">of {hideValues ? "•••" : stats.totalSubscribers.toLocaleString()} total</span>
                    <Dialog open={editTotalDialog} onOpenChange={setEditTotalDialog}>
                      <DialogTrigger asChild>
                        <button
                          onClick={(e) => e.stopPropagation()}
                          aria-label="Edit total subscribers"
                          className="ml-0.5 shrink-0 rounded p-0.5 transition-colors hover:text-black/60"
                        >
                          <Edit2 className="w-2.5 h-2.5" />
                        </button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[350px]" onClick={(e) => e.stopPropagation()}>
                        <DialogHeader><DialogTitle>Edit Total Subscribers</DialogTitle></DialogHeader>
                        <div className="space-y-4 pt-4">
                          <div className="space-y-2">
                            <Label htmlFor="total">Total Subscribers Count</Label>
                            <Input id="total" type="number" placeholder="Enter total subscribers" value={newTotalSubscribers} onChange={e => setNewTotalSubscribers(e.target.value)} />
                          </div>
                          <Button onClick={handleUpdateTotalSubscribers} className="w-full">Update</Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>

                {/* Payment Issues */}
                <div className={cn(panel, pressablePanel, "px-4 sm:px-5 py-4 min-w-0")} {...pressable(() => navigate("/dashboard/failed-payments"))}>
                  <div className="flex items-center justify-between mb-3">
                    <div className={`w-7 h-7 rounded-[8px] flex items-center justify-center ${stats.totalFailedPayments > 0 ? "bg-red-50 dark:bg-red-500/12" : "bg-black/5 dark:bg-white/8"}`}>
                      <AlertTriangle className={`w-3.5 h-3.5 ${stats.totalFailedPayments > 0 ? "text-red-500" : "text-black/35 dark:text-white/30"}`} />
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-black/25 opacity-0 -translate-x-1 transition-[opacity,transform] duration-200 ease-apple group-hover:opacity-100 group-hover:translate-x-0" />
                  </div>
                  <p className={cn(kpiValue, stats.totalFailedPayments > 0 ? "text-red-500" : "text-black dark:text-white")}>
                    {hideValues ? "•••" : <AnimatedNumber value={stats.totalFailedPayments} />}
                  </p>
                  <p className={kpiLabel}>Payment Issues</p>
                  <div className="divide-y divide-black/[0.05] dark:divide-white/5">
                    <div className="flex items-center justify-between py-1">
                      <span className="text-[10px] text-black/40 dark:text-white/30">Abandoned</span>
                      <span className={`text-[10px] font-semibold tabular-nums ${stats.abandonedCheckouts > 0 ? "text-amber-600" : "text-black/30"}`}>{hideValues ? "••" : stats.abandonedCheckouts}</span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span className="text-[10px] text-black/40 dark:text-white/30">Failed</span>
                      <span className={`text-[10px] font-semibold tabular-nums ${stats.failedPayments > 0 ? "text-red-500" : "text-black/30"}`}>{hideValues ? "••" : stats.failedPayments}</span>
                    </div>
                  </div>
                </div>

                {/* File a Refund: a slim row on phones, a card beside the others from lg */}
                <div className={cn(panel, pressablePanel, "col-span-2 lg:col-span-1 px-4 sm:px-5 py-3.5 lg:py-4 min-w-0")} {...pressable(() => setShowRefundDialog(true))}>
                  <div className="flex items-center gap-3 lg:hidden">
                    <div className="w-8 h-8 shrink-0 rounded-[9px] bg-accent/10 flex items-center justify-center">
                      <RotateCcw className="w-4 h-4 text-accent" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold tracking-[-0.01em] text-black dark:text-white">File a refund</p>
                      <p className="text-[11px] text-black/40 dark:text-white/35 truncate">Return a payment to a customer</p>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0 text-black/25 dark:text-white/25" />
                  </div>
                  <div className="hidden lg:block">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-7 h-7 rounded-[8px] bg-accent/10 flex items-center justify-center">
                        <RotateCcw className="w-3.5 h-3.5 text-accent" />
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-black/25 opacity-0 -translate-x-1 transition-[opacity,transform] duration-200 ease-apple group-hover:opacity-100 group-hover:translate-x-0" />
                    </div>
                    <p className={cn(kpiValue, "text-black dark:text-white")}>Refunds</p>
                    <p className={kpiLabel}>File a Refund</p>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-black/35 dark:text-white/25">Return a payment</span>
                      <span className="text-accent text-[10px] font-medium opacity-0 transition-opacity duration-200 group-hover:opacity-100">Open →</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Charts Row ──────────────────────────────────── */}
            <div data-tour="overview-collections" className="grid gap-3 grid-cols-1 lg:grid-cols-3">

              {/* Collections Over Time */}
              <div className={cn(panel, "lg:col-span-2 overflow-hidden flex flex-col")}>
                <div className="px-4 sm:px-5 pt-4 pb-2 flex items-start sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-black dark:text-white">Collections Over Time</p>
                    <p className="text-[11px] text-black/40 dark:text-white/35 mt-0.5">Revenue collected per day</p>
                  </div>
                  <SegmentedControl<typeof chartPeriod> label="Chart period" value={chartPeriod} onChange={setChartPeriod} options={CHART_PERIODS} />
                </div>
                <div className="flex flex-1 flex-col px-2 pb-3">
                  {/* Fills the card when the plan card beside it is taller; the chart is
                      absolutely placed so its own height never feeds back into the row's. */}
                  <div className="relative h-44 sm:h-48 lg:h-auto lg:min-h-48 lg:flex-1">
                    {hasCollections ? (
                      <ResponsiveContainer width="100%" height="100%" className="absolute inset-0">
                        <AreaChart data={timeSeriesData} margin={{ top: 10, right: 14, left: 0, bottom: 0 }}>
                          <defs>
                            <AreaGradient id="collectionsWash" color={CHART_PRIMARY} />
                          </defs>
                          <CartesianGrid {...chartGridProps} />
                          <XAxis dataKey="date" {...chartAxisProps} interval="preserveStartEnd" minTickGap={24} dy={6} />
                          <YAxis
                            {...chartAxisProps}
                            width={54}
                            allowDecimals={false}
                            tickFormatter={hideValues ? () => "•••" : nairaAxisFormatter(collectionsMax)}
                          />
                          <Tooltip {...chartTooltipMotion} cursor={chartCursorLine} content={<ChartTooltip valueFormatter={money} />} />
                          <Area
                            type="monotone"
                            dataKey="value"
                            name="Collected"
                            stroke={CHART_PRIMARY}
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="url(#collectionsWash)"
                            dot={false}
                            activeDot={chartActiveDot(CHART_PRIMARY)}
                            {...chartMotion}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <ChartEmpty message={`No collections in the last ${periodDays} days`} />
                    )}
                  </div>
                </div>
              </div>

              {/* Revenue by Plan */}
              <div className={cn(panel, pressablePanel, "overflow-hidden")} {...pressable(() => setShowRevenueDetailsDialog(true))}>
                <div className="px-4 sm:px-5 pt-4 pb-2 flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-black dark:text-white">Revenue by Plan</p>
                  <ChevronRight className="w-3.5 h-3.5 text-black/25 opacity-0 -translate-x-1 transition-[opacity,transform] duration-200 ease-apple group-hover:opacity-100 group-hover:translate-x-0" />
                </div>
                <div className="px-4 sm:px-5 pb-4">
                  <div className="relative h-36 w-36 mx-auto mb-3">
                    {donutData.length > 0 ? (
                      <>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={donutData}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={46}
                              outerRadius={64}
                              startAngle={90}
                              endAngle={-270}
                              stroke="#fff"
                              strokeWidth={2}
                              cornerRadius={3}
                              activeIndex={activePlanIndex}
                              activeShape={DonutActiveShape}
                              onMouseEnter={(_, index) => setActivePlanIndex(index)}
                              onMouseLeave={() => setActivePlanIndex(undefined)}
                              {...donutMotion}
                            >
                              {donutData.map((entry, i) => (
                                <Cell
                                  key={entry.name}
                                  fill={entry.color}
                                  fillOpacity={activePlanIndex === undefined || activePlanIndex === i ? 1 : 0.3}
                                  style={{ transition: "fill-opacity 200ms var(--ease-out)", outline: "none" }}
                                />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-[15px] font-semibold tracking-[-0.02em] text-black dark:text-white tabular-nums">
                            {hideValues ? "₦•••" : <AnimatedNumber value={activePlan ? activePlan.value : totalRevenueByPlan} format={formatNairaCompact} duration={500} />}
                          </span>
                          <span className="max-w-[76px] truncate text-[10px] text-black/40 dark:text-white/40">{activePlan ? activePlan.name : "Total"}</span>
                        </div>
                      </>
                    ) : (
                      <ChartEmpty message="No revenue yet" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    {donutData.map((item, i) => (
                      <div
                        key={item.name}
                        onMouseEnter={() => setActivePlanIndex(i)}
                        onMouseLeave={() => setActivePlanIndex(undefined)}
                        className={cn(
                          "-mx-2 flex items-center justify-between gap-3 rounded-[8px] px-2 py-1.5 transition-[background-color,opacity] duration-200 ease-apple",
                          activePlanIndex !== undefined && activePlanIndex !== i && "opacity-45",
                          activePlanIndex === i && "bg-black/[0.035]",
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="text-[11px] text-black/60 dark:text-white/50 truncate">{item.name}</span>
                        </div>
                        <span className="text-[11px] font-medium text-black dark:text-white tabular-nums">{money(item.value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Revenue Details Dialog */}
              <Dialog open={showRevenueDetailsDialog} onOpenChange={setShowRevenueDetailsDialog}>
                <DialogContent className="sm:max-w-[600px] max-h-[85dvh] overflow-y-auto">
                  <DialogHeader><DialogTitle>Revenue by Plan — Detailed Breakdown</DialogTitle></DialogHeader>
                  <div className="space-y-6 pt-4">
                    <div className="flex items-center justify-between p-4 bg-black/[0.03] dark:bg-white/4 rounded-xl">
                      <span className="text-[13px] text-black/55 dark:text-white/50">Total Revenue</span>
                      <span className="text-[22px] font-semibold tracking-[-0.02em] text-black dark:text-white tabular-nums">{money(totalRevenueByPlan)}</span>
                    </div>
                    <div className="h-56 w-full">
                      {plansByRevenue.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={plansByRevenue}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={62}
                              outerRadius={92}
                              startAngle={90}
                              endAngle={-270}
                              stroke="#fff"
                              strokeWidth={2}
                              cornerRadius={4}
                              {...donutMotion}
                            >
                              {plansByRevenue.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                            </Pie>
                            <Tooltip {...chartTooltipMotion} content={<ChartTooltip valueFormatter={money} showSeriesName />} />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <ChartEmpty message="No revenue data" />
                      )}
                    </div>
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-black/5 dark:border-white/5">
                          <th className="text-left py-2 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-black/40 dark:text-white/35">Plan</th>
                          <th className="text-right py-2 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-black/40 dark:text-white/35">Revenue</th>
                          <th className="text-right py-2 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-black/40 dark:text-white/35">Share</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.05] dark:divide-white/4">
                        {plansByRevenue.map((item) => (
                          <tr key={item.name}>
                            <td className="py-2.5 px-3 text-[13px] text-black dark:text-white">
                              <div className="flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                <span>{item.name}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right text-[13px] font-medium tabular-nums text-black dark:text-white">{money(item.value)}</td>
                            <td className="py-2.5 px-3 text-right text-[12px] text-black/45 dark:text-white/40 tabular-nums">{totalRevenueByPlan > 0 ? (item.value / totalRevenueByPlan * 100).toFixed(1) : 0}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {/* ── Recent Transactions ─────────────────────────── */}
            <div>
              <div className="flex items-center justify-between px-1 mb-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/40 dark:text-white/35">Recent Transactions</p>
                <div className="flex items-center gap-3">
                  <p className="text-[11px] text-black/35 dark:text-white/25">Last 48 hours</p>
                  <button
                    onClick={() => setShowTransactionFilterDialog(true)}
                    className="flex items-center gap-1 text-[11px] font-medium text-black/50 hover:text-black/75 dark:text-white/40 dark:hover:text-white/60 transition-colors"
                  >
                    <Filter className="w-3 h-3" /> Filter
                  </button>
                </div>
              </div>

              <div className={cn(panel, "overflow-hidden")}>
                {recentTransactions.length === 0 ? (
                  <div className="py-12">
                    <ChartEmpty message="No transactions in the last 48 hours" />
                  </div>
                ) : (
                  <>
                    {/* Mobile list */}
                    <div className="stagger-rows sm:hidden divide-y divide-black/[0.05] dark:divide-white/4">
                      {recentTransactions.map(txn => (
                        <div key={txn.id} className="px-4 py-3">
                          <div className="flex items-center justify-between gap-3 mb-1">
                            <span className="text-[13px] font-medium text-black dark:text-white truncate">{txn.payer_name}</span>
                            <span className="shrink-0 text-[13px] font-semibold text-black dark:text-white tabular-nums">{money(txn.amount)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-[11px] text-black/40 dark:text-white/35 truncate">{txn.plan_name}</span>
                            <TransactionStatus status={txn.status} />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full min-w-[580px]">
                        <thead>
                          <tr className="border-b border-black/5 dark:border-white/5">
                            {["Ref", "Payer", "Plan", "Amount", "Type", "Status", "Date"].map(h => (
                              <th key={h} className="text-left py-3 px-4 text-[10px] font-semibold uppercase tracking-[0.07em] text-black/40 dark:text-white/30">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="stagger-rows divide-y divide-black/[0.05] dark:divide-white/4">
                          {recentTransactions.map(txn => (
                            <tr key={txn.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors">
                              <td className="py-3 px-4 text-[12px] font-mono text-black/45 dark:text-white/40">{txn.reference}</td>
                              <td className="py-3 px-4 text-[13px] text-black dark:text-white">{txn.payer_name}</td>
                              <td className="py-3 px-4 text-[12px] text-black/55 dark:text-white/50 max-w-[160px] truncate">{txn.plan_name}</td>
                              <td className="py-3 px-4 text-[13px] font-semibold text-black dark:text-white tabular-nums">{money(txn.amount)}</td>
                              <td className="py-3 px-4 text-[11px] text-black/45 dark:text-white/40">{txn.type === "subscription" ? "Sub" : "One-Time"}</td>
                              <td className="py-3 px-4"><TransactionStatus status={txn.status} /></td>
                              <td className="py-3 px-4 text-[12px] text-black/40 dark:text-white/35 tabular-nums">{new Date(txn.paid_at).toLocaleDateString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>

            <FloatingSupport />
          </div>
        </div>
      </main>

      <SubscriberManagementDialog open={showSubscriberDialog} onOpenChange={setShowSubscriberDialog} orgId={organization?.id || ""} onSubscriberRemoved={fetchDashboardData} />
      <PayoutRequestDialog open={showPayoutDialog} onOpenChange={setShowPayoutDialog} orgId={organization?.id || ""} availableBalance={availableBalance} onRequestSubmitted={fetchDashboardData} />
      <RefundRequestDialog open={showRefundDialog} onOpenChange={setShowRefundDialog} userEmail={userEmail || ""} orgId={organization?.id || ""} />
      <TransactionFilterDialog open={showTransactionFilterDialog} onOpenChange={setShowTransactionFilterDialog} orgId={organization?.id || ""} orgName={organization?.org_name || "Organization"} />
      {kycApprovalNotification && (
        <KYCApprovalModal notificationId={kycApprovalNotification} onClose={() => setKycApprovalNotification(null)} />
      )}
      <GuidedTour
        open={tourOpen}
        steps={RECURRA_TOUR}
        onClose={() => setTourOpen(false)}
        onFinish={() => {
          setTourOpen(false);
          setTourDoneOpen(true);
        }}
      />
      <TourCompleteDialog open={tourDoneOpen} onOpenChange={setTourDoneOpen} orgName={organization?.org_name} />
    </SidebarInset>
  );
};

/** Status with a dot, so it never relies on colour alone */
const TransactionStatus = ({ status }: { status: string }) => {
  const ok = status === "success";
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium", ok ? "text-black/55 dark:text-white/50" : "text-red-500")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", ok ? "bg-emerald-500" : "bg-red-500")} />
      {ok ? "Success" : "Failed"}
    </span>
  );
};

export default Dashboard;
