import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Ban, Download, Ellipsis, ExternalLink, Link2, Loader2, Plus, QrCode, RefreshCw, ScanQrCode, Search } from "lucide-react";
import { toast } from "sonner";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import { useOrgRole } from "@/hooks/useOrgRole";
import { cn } from "@/lib/utils";
import { APPLE_FONT, card, pageInner } from "@/lib/appleLayout";
import { PremiumLoader } from "@/components/PremiumLoader";
import { FloatingSupport } from "@/components/FloatingSupport";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { SegmentedControl } from "@/components/SegmentedControl";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AreaGradient,
  CHART_PRIMARY,
  ChartTooltip,
  chartActiveDot,
  chartAxisProps,
  chartCursorBar,
  chartCursorLine,
  chartEntryMotion,
  chartGridProps,
  chartTooltipMotion,
  formatNaira,
  formatNairaCompact,
  nairaAxisFormatter,
} from "@/components/charts/chartKit";
import { CopyGlyph, paymentUrl, useCopy } from "@/components/payments/paymentKit";
import { QuickCheckoutDialog } from "@/components/payments/QuickCheckoutDialog";
import { CreatePaymentDialog } from "@/components/payments/CreatePaymentDialog";
import { PaymentQrDialog } from "@/components/payments/PaymentQrDialog";
import { PaymentsLockedDialog, PaymentsLockedNotice } from "@/components/payments/PaymentsLocked";
import { usePaymentAccess } from "@/hooks/usePaymentAccess";

interface PaymentTransaction {
  id: string;
  payment_id: string;
  amount: number;
  paid_at: string;
  payer_email: string;
  payer_name: string;
  paystack_reference: string;
}

interface Payment {
  id: string;
  name: string;
  description: string | null;
  amount: number;
  currency: string;
  is_paid: boolean;
  is_active?: boolean;
  created_at: string;
  one_time_payment_transactions: PaymentTransaction[];
}

interface Organization {
  id: string;
  org_name: string;
  email: string;
  logo_url?: string | null;
}

interface MonthlyData {
  month: string;
  revenue: number;
  count: number;
}

type LinkFilter = "all" | "active" | "cancelled";

const LINK_FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "cancelled", label: "Cancelled" },
] as const;

/** How long a newly created link stays outlined in the list */
const FRESH_HIGHLIGHT_MS = 2600;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// ── Header buttons ────────────────────────────────────────────────────────

const headerButton =
  "flex h-8 items-center justify-center gap-1.5 rounded-full text-[12px] font-medium transition-[background-color,color,opacity,transform] duration-150 ease-apple active:scale-95 disabled:pointer-events-none disabled:opacity-40";
const headerIconButton = cn(
  headerButton,
  "w-8 text-black/50 hover:bg-black/[0.06] hover:text-black/80 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white/80",
);
const headerSecondaryButton = cn(
  headerButton,
  "w-8 bg-white text-black shadow-[0_1px_2px_rgba(0,0,0,0.05),0_0_0_0.5px_rgba(0,0,0,0.08)] hover:bg-white/70 sm:w-auto sm:px-3.5 dark:bg-white/10 dark:text-white dark:shadow-none dark:hover:bg-white/15",
);
const headerPrimaryButton = cn(
  headerButton,
  "px-3 bg-black text-white hover:bg-black/80 sm:px-3.5 dark:bg-white dark:text-black dark:hover:bg-white/85",
);

const cardIconButton =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-black/55 transition-[background-color,color,transform] duration-150 ease-apple hover:bg-black/[0.09] hover:text-black/85 active:scale-90 data-[state=open]:bg-black/[0.09] data-[state=open]:text-black/85 dark:bg-white/[0.08] dark:text-white/60 dark:hover:bg-white/[0.12] dark:hover:text-white";

const menuItemClass =
  "cursor-pointer gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] focus:bg-black/[0.05] focus:text-black dark:focus:bg-white/10 dark:focus:text-white";

const OneTimePayments = () => {
  const navigate = useNavigate();
  const { canCreatePlans, loading: roleLoading } = useOrgRole();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [exporting, setExporting] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [quickOpen, setQuickOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [qrPayment, setQrPayment] = useState<Payment | null>(null);
  // The target outlives the open flag so the dialog's text holds while it animates closed
  const [cancelTarget, setCancelTarget] = useState<Payment | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const paymentAccess = usePaymentAccess(organization?.id);
  const [lockedOpen, setLockedOpen] = useState(false);
  // New links and quick checkouts need payments enabled (own keys or the platform key)
  const openIfAccepting = (open: (value: boolean) => void) => (paymentAccess.accepting ? open(true) : setLockedOpen(true));
  const [cancelling, setCancelling] = useState(false);
  const [filter, setFilter] = useState<LinkFilter>("all");
  const [query, setQuery] = useState("");
  const [freshId, setFreshId] = useState<string | null>(null);

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        navigate("/auth");
        return;
      }

      setUserEmail(user.email);

      let orgId = null;
      let orgData = null;
      const { data: ownedOrg } = await supabase
        .from("organizations")
        .select("id, org_name, email, logo_url")
        .eq("user_id", user.id)
        .maybeSingle();

      if (ownedOrg) {
        orgId = ownedOrg.id;
        orgData = ownedOrg;
      } else {
        const { data: membership } = await supabase
          .from("organization_members")
          .select("org_id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (membership) {
          orgId = membership.org_id;
          const { data: memberOrg } = await supabase
            .from("organizations")
            .select("id, org_name, email, logo_url")
            .eq("id", membership.org_id)
            .maybeSingle();
          
          orgData = memberOrg;
        }
      }

      setOrganization(orgData);
      if (!orgId) return;

      const { data: paymentsData, error } = await supabase
        .from("one_time_payments")
        .select(`
          *,
          one_time_payment_transactions(*)
        `)
        .eq("org_id", orgId)
        // Not a quick checkout. neq(true) alone would also hide links where the flag is empty
        .or("is_quick_payment.is.null,is_quick_payment.eq.false")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching payments:", error);
        toast.error("Failed to load payments");
        return;
      }

      setPayments(paymentsData || []);
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to load payments");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const syncMissingPayments = async () => {
    if (!organization) {
      fetchPayments(true); // Fallback to normal refresh
      return;
    }
    setRefreshing(true);
    try {
      const { data, error } = await supabase.functions.invoke("fetch-paystack-analytics", {
        body: {
          action: "sync_one_time_payments",
          orgId: organization.id,
        },
      });

      if (error) {
        console.error("Sync error response:", error);
      } else if (data?.synced > 0) {
        toast.success(`Synced ${data.synced} missing standard payment${data.synced > 1 ? 's' : ''}!`);
      }
      
      // Always fetch latest data after sync attempt
      await fetchPayments(true);
    } catch (error) {
      console.error("Error syncing payments:", error);
      // Still try to refresh local data even if sync fails
      await fetchPayments(true);
    }
  };

  const allTransactions = payments.flatMap(p => p.one_time_payment_transactions || []);
  const activePayments = payments.filter((p) => p.is_active !== false);

  // Analytics calculations
  const totalCollected = allTransactions.reduce((sum, t) => sum + t.amount, 0);
  const totalTransactions = allTransactions.length;
  const totalPayments = activePayments.length;
  const avgRevenuePerLink = totalPayments > 0 ? (totalCollected / totalPayments) : 0;

  // Monthly revenue data for chart
  const getMonthlyData = (): MonthlyData[] => {
    const monthlyMap = new Map<string, { revenue: number; count: number }>();
    const now = new Date();
    
    // Initialize last 6 months
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      monthlyMap.set(key, { revenue: 0, count: 0 });
    }

    // Aggregate paid transactions
    allTransactions.forEach((txn) => {
      if (txn.paid_at) {
        const date = new Date(txn.paid_at);
        const key = date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
        if (monthlyMap.has(key)) {
          const current = monthlyMap.get(key)!;
          monthlyMap.set(key, {
            revenue: current.revenue + txn.amount,
            count: current.count + 1,
          });
        }
      }
    });

    return Array.from(monthlyMap.entries()).map(([month, data]) => ({
      month,
      revenue: data.revenue,
      count: data.count,
    }));
  };

  const monthlyData = getMonthlyData();

  // Export to Excel
  const handleExport = () => {
    setExporting(true);
    try {
      const now = new Date();
      const startOfYear = new Date(now.getFullYear(), 0, 1);

      // Filter transactions from this year
      const yearTransactions = allTransactions
        .filter((t) => t.paid_at && new Date(t.paid_at) >= startOfYear)
        .sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime());

      // Monthly summary
      const monthlySummary: Record<string, { revenue: number; count: number }> = {};
      for (let i = 0; i <= now.getMonth(); i++) {
        const monthName = new Date(now.getFullYear(), i, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
        monthlySummary[monthName] = { revenue: 0, count: 0 };
      }

      yearTransactions.forEach((txn) => {
        if (txn.paid_at) {
          const date = new Date(txn.paid_at);
          const monthName = date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
          if (monthlySummary[monthName]) {
            monthlySummary[monthName].revenue += txn.amount;
            monthlySummary[monthName].count += 1;
          }
        }
      });

      const summaryData = Object.entries(monthlySummary).map(([month, data]) => ({
        Month: month,
        "Total Revenue (₦)": data.revenue,
        "Transaction Count": data.count,
      }));

      const transactionsData = yearTransactions.map((t) => {
        const parentLink = payments.find(p => p.id === t.payment_id);
        return {
          "Payment Link Name": parentLink?.name || "Unknown",
          "Amount (₦)": t.amount,
          "Payer Name": t.payer_name || "N/A",
          "Payer Email": t.payer_email || "N/A",
          "Paid Date": new Date(t.paid_at).toLocaleDateString(),
          "Reference": t.paystack_reference,
        };
      });

      const wb = XLSX.utils.book_new();
      const summaryWs = XLSX.utils.json_to_sheet(summaryData);
      const transactionsWs = XLSX.utils.json_to_sheet(transactionsData);

      XLSX.utils.book_append_sheet(wb, summaryWs, "Monthly Summary");
      XLSX.utils.book_append_sheet(wb, transactionsWs, "All Transactions");

      const fileName = `standard-payments-transactions-${now.getFullYear()}.xlsx`;
      XLSX.writeFile(wb, fileName);
      toast.success("Export downloaded successfully!");
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Failed to export data");
    } finally {
      setExporting(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const { error } = await supabase
        .from("one_time_payments")
        .update({ is_active: false })
        .eq("id", cancelTarget.id);

      if (error) throw error;

      toast.success("Payment link cancelled");
      setCancelOpen(false);
      fetchPayments(true);
    } catch (error) {
      console.error("Error cancelling link:", error);
      toast.error("Couldn't cancel the payment link");
    } finally {
      setCancelling(false);
    }
  };

  const requestCancel = (payment: Payment) => {
    setCancelTarget(payment);
    setCancelOpen(true);
  };

  const handleCreated = useCallback((paymentId: string) => {
    setFilter("all");
    setQuery("");
    setFreshId(paymentId);
    fetchPayments(true);
    // fetchPayments is a plain function recreated each render; it reads nothing stale
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Outline a newly created link for a moment so the eye finds it
  useEffect(() => {
    if (!freshId) return;
    const timer = window.setTimeout(() => setFreshId(null), FRESH_HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [freshId]);

  // /payments/create (and ?new=1) open the create dialog on this page
  useEffect(() => {
    if (searchParams.get("new") !== "1" || roleLoading || loading || paymentAccess.loading) return;
    if (canCreatePlans && organization) (paymentAccess.accepting ? setCreateOpen : setLockedOpen)(true);
    const next = new URLSearchParams(searchParams);
    next.delete("new");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, roleLoading, loading, canCreatePlans, organization, paymentAccess.loading, paymentAccess.accepting]);

  const header = (
    <header
      className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-black/5 bg-[#f5f5f7]/80 px-3 backdrop-blur-xl backdrop-saturate-150 sm:gap-3 sm:px-4 dark:border-white/5 dark:bg-black/80"
      style={{ fontFamily: APPLE_FONT }}
    >
      <SidebarTrigger className="shrink-0 opacity-50 transition-opacity hover:opacity-100" />
      <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em] text-black dark:text-white">Standard Payments</h1>
      {organization && (
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            onClick={syncMissingPayments}
            disabled={refreshing}
            className={headerIconButton}
            aria-label="Sync with Paystack"
            title="Sync with Paystack"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          </button>
          <button onClick={() => openIfAccepting(setQuickOpen)} className={headerSecondaryButton} aria-label="Quick Checkout">
            <ScanQrCode className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Quick Checkout</span>
          </button>
          {canCreatePlans && (
            <button onClick={() => openIfAccepting(setCreateOpen)} className={headerPrimaryButton}>
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New link</span>
            </button>
          )}
        </div>
      )}
    </header>
  );

  if (loading) {
    return (
      <SidebarInset>
        {header}
        <PremiumLoader message="Loading payments" variant="links" />
        <FloatingSupport />
      </SidebarInset>
    );
  }

  const cancelledCount = payments.length - activePayments.length;
  const search = query.trim().toLowerCase();
  const visiblePayments = payments.filter((payment) => {
    const active = payment.is_active !== false;
    if (filter === "active" && !active) return false;
    if (filter === "cancelled" && active) return false;
    if (!search) return true;
    return payment.name.toLowerCase().includes(search) || !!payment.description?.toLowerCase().includes(search);
  });
  const revenueMax = monthlyData.reduce((max, month) => Math.max(max, month.revenue), 0);

  return (
    <SidebarInset className="flex-1 flex flex-col">
      {header}

      <main className="flex-1 overflow-auto bg-[#f5f5f7] dark:bg-black" style={{ fontFamily: APPLE_FONT }}>
        <div className={pageInner}>
          {organization && <PaymentsLockedNotice access={paymentAccess} />}

          {/* ── Overview ──────────────────────────────────────────── */}
          <section>
            <div className="mb-2 flex items-center justify-between px-1">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/40 dark:text-white/35">Overview</h2>
              <button
                onClick={handleExport}
                disabled={exporting || allTransactions.length === 0}
                className="-my-1 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium text-black/45 transition-[background-color,color,transform] duration-150 ease-apple hover:bg-black/5 hover:text-black/75 active:scale-95 disabled:pointer-events-none disabled:opacity-40 dark:text-white/45 dark:hover:bg-white/10 dark:hover:text-white/75"
                title="Download this year's payments as a spreadsheet"
              >
                {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Export
              </button>
            </div>
            <div className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi
                label="Collected"
                value={<AnimatedNumber value={totalCollected} format={formatNairaCompact} />}
                detail={totalCollected >= 10_000 ? formatNaira(totalCollected) : "Across all links"}
              />
              <Kpi label="Payments" value={<AnimatedNumber value={totalTransactions} />} detail="Successful" />
              <Kpi
                label="Active links"
                value={<AnimatedNumber value={totalPayments} />}
                detail={cancelledCount > 0 ? `${cancelledCount} cancelled` : "Accepting payments"}
              />
              <Kpi label="Average per link" value={<AnimatedNumber value={avgRevenuePerLink} format={formatNairaCompact} />} detail="Per active link" />
            </div>
          </section>

          {/* ── Trends ────────────────────────────────────────────── */}
          {allTransactions.length > 0 && (
            <section className="grid gap-3 lg:grid-cols-2">
              <ChartCard title="Revenue" subtitle="Collected each month, last 6 months">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyData} margin={{ top: 10, right: 14, left: 0, bottom: 0 }}>
                    <defs>
                      <AreaGradient id="otpRevenueWash" color={CHART_PRIMARY} />
                    </defs>
                    <CartesianGrid {...chartGridProps} />
                    <XAxis dataKey="month" {...chartAxisProps} dy={6} minTickGap={12} />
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
                      fill="url(#otpRevenueWash)"
                      dot={false}
                      activeDot={chartActiveDot(CHART_PRIMARY)}
                      {...chartEntryMotion()}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Payments" subtitle="Successful payments each month">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData} margin={{ top: 10, right: 14, left: 0, bottom: 0 }}>
                    <CartesianGrid {...chartGridProps} />
                    <XAxis dataKey="month" {...chartAxisProps} dy={6} minTickGap={12} />
                    <YAxis {...chartAxisProps} allowDecimals={false} width={32} />
                    <Tooltip
                      {...chartTooltipMotion}
                      cursor={chartCursorBar}
                      content={<ChartTooltip valueFormatter={(v) => `${Math.round(v).toLocaleString()} ${Math.round(v) === 1 ? "payment" : "payments"}`} />}
                    />
                    <Bar dataKey="count" name="Payments" fill={CHART_PRIMARY} radius={[4, 4, 0, 0]} maxBarSize={24} {...chartEntryMotion(120)} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </section>
          )}

          {/* ── Links ─────────────────────────────────────────────── */}
          <section>
            <div className="mb-3 flex flex-col gap-2.5 px-1 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-black/40 dark:text-white/35">Payment links</h2>
              {payments.length > 0 && (
                <div className="flex items-center gap-2">
                  {payments.length > 3 && (
                    <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-black/35 dark:text-white/35" />
                      <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search links"
                        aria-label="Search payment links"
                        className="h-9 w-full rounded-full bg-black/[0.05] pl-8 pr-3 text-base text-black outline-none transition-[background-color,box-shadow] duration-150 ease-apple placeholder:text-black/35 focus:bg-white focus:ring-2 focus:ring-accent/30 sm:h-8 sm:text-[13px] dark:bg-white/[0.08] dark:text-white dark:placeholder:text-white/35 dark:focus:bg-white/[0.12]"
                      />
                    </div>
                  )}
                  {cancelledCount > 0 && (
                    <SegmentedControl<LinkFilter> label="Show links" value={filter} onChange={setFilter} options={LINK_FILTERS} className="shrink-0" />
                  )}
                </div>
              )}
            </div>

            {payments.length === 0 ? (
              <div className={cn(card, "animate-rise-in px-6 py-14 text-center")}>
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-[16px] bg-accent/10 text-accent">
                  <Link2 className="h-6 w-6" />
                </div>
                <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-black dark:text-white">Create your first payment link</h3>
                <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-black/45 dark:text-white/45">
                  One link, any number of customers. Share it in a message, on your website or as a QR code.
                </p>
                <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
                  {canCreatePlans && organization && (
                    <button onClick={() => openIfAccepting(setCreateOpen)} className={cn(headerPrimaryButton, "h-10 px-5 text-[13px] sm:px-5")}>
                      <Plus className="h-4 w-4" strokeWidth={2.5} /> New payment link
                    </button>
                  )}
                  {organization && (
                    <button onClick={() => openIfAccepting(setQuickOpen)} className={cn(headerSecondaryButton, "h-10 w-auto px-5 text-[13px] sm:px-5")}>
                      <ScanQrCode className="h-4 w-4" /> Quick Checkout
                    </button>
                  )}
                </div>
              </div>
            ) : visiblePayments.length === 0 ? (
              <div className={cn(card, "animate-rise-in px-6 py-12 text-center")}>
                <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/[0.04] dark:bg-white/[0.06]">
                  <Search className="h-[18px] w-[18px] text-black/30 dark:text-white/30" />
                </div>
                <p className="text-[14px] font-semibold text-black dark:text-white">
                  {search ? `No links match “${query.trim()}”` : filter === "cancelled" ? "No cancelled links" : "No active links"}
                </p>
                <button
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                  className="mt-2 text-[13px] font-medium text-accent hover:underline"
                >
                  Show all links
                </button>
              </div>
            ) : (
              <div key={filter} className="stagger-rows grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visiblePayments.map((payment) => (
                  <PaymentLinkCard
                    key={payment.id}
                    payment={payment}
                    fresh={payment.id === freshId}
                    onShowQr={() => setQrPayment(payment)}
                    onCancel={() => requestCancel(payment)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {organization && (
        <>
          <QuickCheckoutDialog orgId={organization.id} open={quickOpen} onOpenChange={setQuickOpen} />
          <CreatePaymentDialog orgId={organization.id} open={createOpen} onOpenChange={setCreateOpen} onCreated={handleCreated} />
        </>
      )}
      <PaymentsLockedDialog open={lockedOpen} onOpenChange={setLockedOpen} access={paymentAccess} />
      <PaymentQrDialog payment={qrPayment} onOpenChange={(open) => !open && setQrPayment(null)} />

      <AlertDialog open={cancelOpen} onOpenChange={(open) => !cancelling && setCancelOpen(open)}>
        <AlertDialogContent className="sm:max-w-[400px]" style={{ fontFamily: APPLE_FONT }}>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[17px] tracking-[-0.01em]">Cancel this payment link?</AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] leading-relaxed">
              <span className="font-medium text-black/70 dark:text-white/70">{cancelTarget?.name}</span> will stop accepting payments, and anyone who
              opens it will see that it's no longer available. Payments already received aren't affected. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-2 gap-2 sm:gap-0">
            <AlertDialogCancel disabled={cancelling} className="h-11 rounded-[12px] sm:h-10">
              Keep link
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                confirmCancel();
              }}
              disabled={cancelling}
              className="h-11 rounded-[12px] bg-red-600 text-white hover:bg-red-600/90 sm:h-10"
            >
              {cancelling && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Cancel link
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <FloatingSupport />
    </SidebarInset>
  );
};

// ── Pieces ────────────────────────────────────────────────────────────────

function Kpi({ label, value, detail }: { label: string; value: React.ReactNode; detail: string }) {
  return (
    <div className={cn(card, "min-w-0 px-4 py-4 sm:px-5")}>
      <p className="mb-2.5 truncate text-[11px] font-medium uppercase tracking-[0.05em] text-black/45 dark:text-white/40">{label}</p>
      <p className="truncate text-[22px] font-semibold leading-none tracking-[-0.02em] text-black tabular-nums sm:text-[24px] dark:text-white">{value}</p>
      <p className="mt-1.5 truncate text-[11px] text-black/35 tabular-nums dark:text-white/35">{detail}</p>
    </div>
  );
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className={cn(card, "min-w-0 overflow-hidden")}>
      <div className="px-4 pb-1 pt-4 sm:px-5">
        <p className="text-[13px] font-semibold text-black dark:text-white">{title}</p>
        <p className="mt-0.5 text-[11px] text-black/40 dark:text-white/35">{subtitle}</p>
      </div>
      <div className="h-44 px-2 pb-3 sm:h-48">{children}</div>
    </div>
  );
}

function StatusPill({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
        active ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-black/[0.05] text-black/45 dark:bg-white/[0.08] dark:text-white/45",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-emerald-500" : "bg-black/25 dark:bg-white/30")} />
      {active ? "Active" : "Cancelled"}
    </span>
  );
}

interface PaymentLinkCardProps {
  payment: Payment;
  fresh: boolean;
  onShowQr: () => void;
  onCancel: () => void;
}

function PaymentLinkCard({ payment, fresh, onShowQr, onCancel }: PaymentLinkCardProps) {
  const { copied, copy } = useCopy();
  const transactions = payment.one_time_payment_transactions || [];
  const collected = transactions.reduce((sum, t) => sum + t.amount, 0);
  const active = payment.is_active !== false;
  const url = paymentUrl(payment.id);

  return (
    <article
      className={cn(
        card,
        "flex min-w-0 flex-col p-5 transition-shadow duration-700 ease-apple",
        fresh && "shadow-[0_0_0_2px_hsl(var(--accent)/0.5),0_10px_28px_-10px_hsl(var(--accent)/0.45)]",
      )}
    >
      <div className={cn("flex flex-1 flex-col", !active && "opacity-60")}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-black dark:text-white" title={payment.name}>
              {payment.name}
            </h3>
            <p className="mt-0.5 text-[11px] text-black/35 dark:text-white/35">Created {formatDate(payment.created_at)}</p>
          </div>
          <StatusPill active={active} />
        </div>

        {payment.description && (
          <p className="mt-3 line-clamp-2 text-[12px] leading-relaxed text-black/45 dark:text-white/45">{payment.description}</p>
        )}

        <p className="mt-4 flex items-baseline gap-1.5">
          <span className="text-[26px] font-semibold leading-none tracking-[-0.025em] text-black tabular-nums dark:text-white">
            {formatNaira(payment.amount)}
          </span>
          <span className="text-[11px] text-black/35 dark:text-white/35">per payment</span>
        </p>

        {/* Pushes the figures to the bottom so cards in a row line up */}
        <div className="min-h-4 flex-1" />

        <dl className="grid grid-cols-2 divide-x divide-black/[0.06] rounded-[12px] bg-black/[0.025] py-2.5 dark:divide-white/10 dark:bg-white/[0.04]">
          <div className="min-w-0 px-3">
            <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-black/40 dark:text-white/40">Collected</dt>
            <dd className="mt-0.5 truncate text-[14px] font-semibold text-black tabular-nums dark:text-white" title={formatNaira(collected)}>
              {formatNairaCompact(collected)}
            </dd>
          </div>
          <div className="min-w-0 px-3">
            <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-black/40 dark:text-white/40">Payments</dt>
            <dd className="mt-0.5 text-[14px] font-semibold text-black tabular-nums dark:text-white">{transactions.length.toLocaleString()}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-4 flex items-center gap-2">
        {active ? (
          <>
            <button
              onClick={() => copy(url)}
              className={cn(
                "flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full text-[12px] font-medium transition-[background-color,color,transform] duration-200 ease-apple active:scale-[0.97]",
                copied
                  ? "bg-accent/10 text-accent"
                  : "bg-black text-white hover:bg-black/80 dark:bg-white dark:text-black dark:hover:bg-white/85",
              )}
            >
              <CopyGlyph copied={copied} />
              <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
            </button>
            <button onClick={onShowQr} className={cardIconButton} aria-label={`Show QR code for ${payment.name}`} title="QR code">
              <QrCode className="h-4 w-4" />
            </button>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger className={cardIconButton} aria-label={`More actions for ${payment.name}`}>
                <Ellipsis className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="w-52 rounded-[12px] border-black/[0.06] p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.18),0_0_0_0.5px_rgba(0,0,0,0.04)] dark:border-white/10"
                style={{ fontFamily: APPLE_FONT }}
              >
                <DropdownMenuItem asChild className={menuItemClass}>
                  <a href={url} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-4 w-4 text-black/45 dark:text-white/45" /> Open payment page
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="mx-1 my-1 bg-black/[0.06] dark:bg-white/10" />
                <DropdownMenuItem
                  onSelect={onCancel}
                  className={cn(menuItemClass, "text-red-600 focus:bg-red-500/10 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400")}
                >
                  <Ban className="h-4 w-4" /> Cancel link
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : (
          <p className="flex h-9 items-center gap-1.5 text-[12px] text-black/40 dark:text-white/40">
            <Ban className="h-3.5 w-3.5" /> No longer accepting payments
          </p>
        )}
      </div>
    </article>
  );
}

export default OneTimePayments;
