import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  CheckCircle2,
  CircleSlash,
  CreditCard,
  Download,
  History,
  Loader2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Wallet,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { PremiumLoader } from "@/components/PremiumLoader";
import { FloatingSupport } from "@/components/FloatingSupport";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { SegmentedControl } from "@/components/SegmentedControl";
import { SidebarInset } from "@/components/ui/sidebar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CopyGlyph, useCopy } from "@/components/payments/paymentKit";
import {
  EmptyState,
  Initials,
  PageBody,
  PageHeader,
  Pager,
  Panel,
  SearchField,
  StatTile,
  StatusPill,
  formatDate,
  headerIconButton,
  headerSecondaryButton,
  listDivider,
  naira,
  rowPrimaryButton,
  tableCell,
  tableHeadCell,
  tableRow,
} from "@/components/pageKit";

const ITEMS_PER_PAGE = 30;
const MAX_RETRIES = 3;

interface FailedPayment {
  id: string;
  email: string;
  customer_name: string | null;
  amount: number;
  plan_name: string;
  failure_reason: string | null;
  failed_at: string;
  retry_count: number;
  last_retry_at: string | null;
  status: string;
  reference: string;
}

interface RetryQueueItem {
  id: string;
  subscriber_id?: string;
  email: string;
  customer_name: string | null;
  amount: number;
  retry_count: number;
  last_retry_at: string | null;
  payment_failed_at: string | null;
  status: string;
  plan_name: string;
  failure_reason: string | null;
  reference: string;
  has_authorization: boolean;
  is_exhausted: boolean;
}

interface Organization {
  id: string;
  org_name: string;
  email: string;
  logo_url?: string | null;
  paystack_connected?: boolean | null;
}

type StatusFilter = "all" | "failed" | "abandoned";
type View = "history" | "recovery";

const getDefaultFailureReason = (status: string): string => {
  if (status === "abandoned") return "Customer left checkout before paying";
  if (status === "failed") return "Card declined or insufficient funds";
  if (status === "cancelled") return "Subscription cancelled by customer";
  return "Payment failed for an unknown reason";
};

const fieldClass =
  "h-9 w-full rounded-[10px] bg-black/[0.05] px-3 text-base text-black outline-none transition-[background-color,box-shadow] duration-150 ease-apple focus:bg-white focus:shadow-[0_0_0_3px_hsl(var(--accent)/0.15),0_0_0_1px_hsl(var(--accent)/0.4)] sm:text-[13px] dark:bg-white/[0.08] dark:text-white";

const DashboardFailedPayments = () => {
  const navigate = useNavigate();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [failedPayments, setFailedPayments] = useState<FailedPayment[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [view, setView] = useState<View>("history");
  const [retryQueue, setRetryQueue] = useState<RetryQueueItem[]>([]);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [queueLoading, setQueueLoading] = useState(false);

  const uniquePlans = useMemo(() => {
    const plans = new Set<string>();
    failedPayments.forEach((p) => p.plan_name && plans.add(p.plan_name));
    return Array.from(plans).sort();
  }, [failedPayments]);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      let orgData = null;
      const { data: ownedOrg } = await supabase
        .from("organizations")
        .select("id, org_name, email, logo_url, paystack_connected")
        .eq("user_id", user.id)
        .maybeSingle();

      if (ownedOrg) {
        orgData = ownedOrg;
      } else {
        const { data: membership } = await supabase
          .from("organization_members")
          .select("org_id")
          .eq("user_id", user.id)
          .maybeSingle();
        if (membership) {
          const { data: staffOrg } = await supabase
            .from("organizations")
            .select("id, org_name, email, logo_url, paystack_connected")
            .eq("id", membership.org_id)
            .maybeSingle();
          orgData = staffOrg;
        }
      }

      if (!orgData) {
        navigate("/auth");
        return;
      }

      setOrganization(orgData);
      await Promise.all([fetchFailedPayments(orgData), fetchRetryQueue(orgData)]);
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const fetchFailedPayments = async (org: Organization) => {
    if (!org?.paystack_connected) {
      toast.error("Paystack keys not configured");
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke("fetch-paystack-analytics", {
        body: { orgId: org.id, action: "failed_transactions" },
      });

      if (error) throw error;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const payments: FailedPayment[] = (data?.failedTransactions || []).map((txn: any) => ({
        id: txn.id?.toString() || txn.reference,
        email: txn.customer?.email || "Unknown",
        customer_name: txn.customer?.first_name
          ? `${txn.customer.first_name} ${txn.customer.last_name || ""}`.trim()
          : txn.metadata?.customer_name || null,
        amount: txn.amount / 100,
        plan_name: txn.plan?.name || txn.metadata?.plan_name || "Standard Payment",
        failure_reason: txn.gateway_response || txn.message || getDefaultFailureReason(txn.status),
        failed_at: txn.created_at || txn.transaction_date,
        retry_count: 0,
        last_retry_at: null,
        status: txn.status,
        reference: txn.reference,
      }));

      setFailedPayments(payments);
    } catch (error) {
      console.error("Error fetching failed payments:", error);
      toast.error("Failed to load failed payments");
    }
  };

  const fetchRetryQueue = async (org: Organization) => {
    setQueueLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("retry-failed-payments", {
        body: { orgId: org.id, action: "status" },
      });
      if (error) throw error;
      setRetryQueue(data?.retryQueue || []);
    } catch (error) {
      console.error("Error fetching retry queue:", error);
    } finally {
      setQueueLoading(false);
    }
  };

  const refresh = async () => {
    if (!organization) return;
    setRefreshing(true);
    await Promise.all([fetchFailedPayments(organization), fetchRetryQueue(organization)]);
    setRefreshing(false);
  };

  const handleRetry = async (subscriberId: string, queueItemId: string) => {
    setRetryingId(queueItemId);
    try {
      const { data, error } = await supabase.functions.invoke("retry-failed-payments", {
        body: { subscriberId, action: "retry_one" },
      });

      if (error) throw error;

      if (data.success) {
        toast.success(data.message);
        if (organization) {
          fetchRetryQueue(organization);
          fetchFailedPayments(organization);
        }
      } else {
        toast.error(data.message || "Retry failed");
        if (organization) fetchRetryQueue(organization);
      }
    } catch (error) {
      console.error("Retry error:", error);
      toast.error("An error occurred during retry");
    } finally {
      setRetryingId(null);
    }
  };

  const query = search.trim().toLowerCase();
  const filteredPayments = useMemo(() => {
    return failedPayments.filter((payment) => {
      if (statusFilter !== "all" && payment.status !== statusFilter) return false;
      if (planFilter !== "all" && payment.plan_name !== planFilter) return false;
      if (query) {
        const haystack = `${payment.customer_name || ""} ${payment.email} ${payment.reference}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (dateFrom && new Date(payment.failed_at) < new Date(dateFrom)) return false;
      if (dateTo) {
        const toDate = new Date(dateTo);
        toDate.setHours(23, 59, 59, 999);
        if (new Date(payment.failed_at) > toDate) return false;
      }
      return true;
    });
  }, [failedPayments, statusFilter, planFilter, query, dateFrom, dateTo]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, planFilter, query, dateFrom, dateTo]);

  const totalPages = Math.ceil(filteredPayments.length / ITEMS_PER_PAGE);
  const paginatedPayments = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredPayments.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredPayments, currentPage]);

  const failed = failedPayments.filter((p) => p.status === "failed");
  const abandonedCount = failedPayments.filter((p) => p.status === "abandoned").length;
  const atRisk = failed.reduce((sum, p) => sum + (p.amount || 0), 0);
  const readyToRetry = retryQueue.filter((item) => item.has_authorization && item.retry_count < MAX_RETRIES);
  const recoverable = readyToRetry.reduce((sum, item) => sum + (item.amount || 0), 0);

  const extraFilterCount = (planFilter !== "all" ? 1 : 0) + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0);
  const hasActiveFilters = statusFilter !== "all" || !!query || extraFilterCount > 0;

  const clearFilters = () => {
    setStatusFilter("all");
    setSearch("");
    setDateFrom("");
    setDateTo("");
    setPlanFilter("all");
  };

  const handleExportToExcel = () => {
    if (filteredPayments.length === 0) {
      toast.error("No payments to export");
      return;
    }

    setExporting(true);
    try {
      const exportData = filteredPayments.map((payment) => ({
        "Customer Name": payment.customer_name || "Unknown",
        Email: payment.email,
        "Amount (₦)": payment.amount,
        Plan: payment.plan_name,
        Status: payment.status.charAt(0).toUpperCase() + payment.status.slice(1),
        "Failure Reason": payment.failure_reason || "Unknown",
        "Failed Date": new Date(payment.failed_at).toLocaleDateString(),
        Reference: payment.reference,
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportData);
      ws["!cols"] = [{ wch: 20 }, { wch: 30 }, { wch: 12 }, { wch: 20 }, { wch: 12 }, { wch: 40 }, { wch: 12 }, { wch: 25 }];
      XLSX.utils.book_append_sheet(wb, ws, "Failed Payments");
      XLSX.writeFile(wb, `failed-payments-${statusFilter}-${new Date().toISOString().split("T")[0]}.xlsx`);
      toast.success(`Exported ${filteredPayments.length} payment${filteredPayments.length === 1 ? "" : "s"}`);
    } catch {
      toast.error("Failed to export");
    } finally {
      setExporting(false);
    }
  };

  const header = (
    <PageHeader
      title="Failed Payments"
      actions={
        organization && (
          <>
            <button onClick={refresh} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            </button>
            <button
              onClick={handleExportToExcel}
              disabled={exporting || filteredPayments.length === 0}
              className={cn(headerSecondaryButton, "w-8 px-0 sm:w-auto sm:px-3.5")}
              aria-label="Export to Excel"
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Export</span>
            </button>
          </>
        )
      }
    />
  );

  if (loading) {
    return (
      <SidebarInset className="flex flex-1 flex-col">
        {header}
        <PremiumLoader message="Loading payments" variant="list" />
        <FloatingSupport />
      </SidebarInset>
    );
  }

  return (
    <SidebarInset className="flex flex-1 flex-col">
      {header}

      <PageBody>
        {/* ── Summary ─────────────────────────────────────────── */}
        <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            icon={Wallet}
            tone={atRisk > 0 ? "critical" : "neutral"}
            label="Revenue at risk"
            value={<AnimatedNumber value={atRisk} format={naira} />}
            detail={`Across ${failed.length} failed charge${failed.length === 1 ? "" : "s"}`}
          />
          <StatTile
            icon={AlertTriangle}
            tone={failed.length > 0 ? "critical" : "neutral"}
            label="Failed"
            value={<AnimatedNumber value={failed.length} />}
            detail="Declined by the bank"
            onClick={() => {
              setView("history");
              setStatusFilter("failed");
            }}
          />
          <StatTile
            icon={CircleSlash}
            label="Abandoned"
            value={<AnimatedNumber value={abandonedCount} />}
            detail="Left at checkout"
            onClick={() => {
              setView("history");
              setStatusFilter("abandoned");
            }}
          />
          <StatTile
            icon={RotateCcw}
            tone="accent"
            label="Recoverable"
            value={<AnimatedNumber value={recoverable} format={naira} />}
            detail={`${readyToRetry.length} ready to retry`}
            onClick={() => setView("recovery")}
          />
        </section>

        {/* ── View switch ─────────────────────────────────────── */}
        <div className="flex items-center justify-between gap-3">
          <SegmentedControl<View>
            label="View"
            value={view}
            onChange={setView}
            options={[
              { value: "history", label: "History" },
              {
                value: "recovery",
                label: (
                  <span className="flex items-center gap-1.5">
                    Recovery
                    {retryQueue.length > 0 && (
                      <span className="min-w-[16px] rounded-full bg-red-500 px-1 text-center text-[10px] font-semibold leading-4 text-white tabular-nums">
                        {retryQueue.length}
                      </span>
                    )}
                  </span>
                ),
              },
            ]}
            className="[&_button]:px-4 [&_button]:py-1.5 [&_button]:text-[12px]"
          />
        </div>

        <div key={view} className="animate-rise-in">
          {view === "history" ? (
            <Panel bodyClassName="min-w-0">
              <div className="flex items-center gap-2 border-b border-black/[0.05] px-4 py-3 sm:px-5 dark:border-white/[0.06]">
                <SearchField value={search} onChange={setSearch} placeholder="Name, email or reference" className="min-w-0 flex-1 sm:max-w-xs" />
                <div className="ml-auto hidden sm:block">
                  <SegmentedControl<StatusFilter>
                    label="Status"
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      { value: "all", label: "All" },
                      { value: "failed", label: "Failed" },
                      { value: "abandoned", label: "Abandoned" },
                    ]}
                  />
                </div>
                <FilterPopover
                  count={extraFilterCount}
                  plans={uniquePlans}
                  plan={planFilter}
                  onPlan={setPlanFilter}
                  from={dateFrom}
                  to={dateTo}
                  onFrom={setDateFrom}
                  onTo={setDateTo}
                />
              </div>

              {/* Status filter on phones sits on its own row, full width */}
              <div className="border-b border-black/[0.05] px-4 py-2.5 sm:hidden dark:border-white/[0.06]">
                <SegmentedControl<StatusFilter>
                  label="Status"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: "all", label: `All ${failedPayments.length}` },
                    { value: "failed", label: `Failed ${failed.length}` },
                    { value: "abandoned", label: `Abandoned ${abandonedCount}` },
                  ]}
                  className="flex w-full [&_button]:flex-1"
                />
              </div>

              {hasActiveFilters && (
                <div className="flex items-center justify-between gap-3 bg-black/[0.015] px-4 py-2 text-[12px] sm:px-5 dark:bg-white/[0.02]">
                  <span className="text-black/50 tabular-nums dark:text-white/45">
                    {filteredPayments.length.toLocaleString()} of {failedPayments.length.toLocaleString()} payments
                  </span>
                  <button onClick={clearFilters} className="flex items-center gap-1 font-medium text-accent transition-opacity hover:opacity-70">
                    <X className="h-3 w-3" strokeWidth={2.5} /> Clear
                  </button>
                </div>
              )}

              {filteredPayments.length === 0 ? (
                failedPayments.length === 0 ? (
                  <EmptyState
                    icon={CheckCircle2}
                    tone="positive"
                    title="No failed payments"
                    description="Every charge has gone through. Declined or abandoned payments will appear here."
                  />
                ) : (
                  <EmptyState
                    icon={SlidersHorizontal}
                    title="No matches"
                    description="Nothing fits these filters. Try a different search or clear them."
                    action={
                      <button onClick={clearFilters} className={headerSecondaryButton}>
                        Clear filters
                      </button>
                    }
                  />
                )
              ) : (
                <>
                  {/* Desktop */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-black/[0.05] dark:border-white/[0.06]">
                          <th className={tableHeadCell}>Customer</th>
                          <th className={cn(tableHeadCell, "text-right")}>Amount</th>
                          <th className={tableHeadCell}>Status</th>
                          <th className={tableHeadCell}>Reason</th>
                          <th className={cn(tableHeadCell, "hidden lg:table-cell")}>Reference</th>
                          <th className={cn(tableHeadCell, "text-right")}>Date</th>
                        </tr>
                      </thead>
                      <tbody className={listDivider}>
                        {paginatedPayments.map((payment) => (
                          <tr key={payment.id} className={tableRow}>
                            <td className={tableCell}>
                              <div className="flex min-w-0 items-center gap-3">
                                <Initials name={payment.customer_name || payment.email} className="h-8 w-8 text-[11px]" />
                                <div className="min-w-0">
                                  <p className="max-w-[200px] truncate text-[13px] font-medium text-black dark:text-white">
                                    {payment.customer_name || payment.email.split("@")[0]}
                                  </p>
                                  <p className="max-w-[200px] truncate text-[11px] text-black/40 dark:text-white/40">
                                    {payment.plan_name}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className={cn(tableCell, "whitespace-nowrap text-right text-[13px] font-semibold text-black tabular-nums dark:text-white")}>
                              {naira(payment.amount)}
                            </td>
                            <td className={tableCell}>
                              <PaymentStatus status={payment.status} />
                            </td>
                            <td className={tableCell}>
                              <p
                                className="max-w-[260px] truncate text-[12px] text-black/55 dark:text-white/50"
                                title={payment.failure_reason || undefined}
                              >
                                {payment.failure_reason || "Unknown"}
                              </p>
                            </td>
                            <td className={cn(tableCell, "hidden lg:table-cell")}>
                              <ReferenceChip reference={payment.reference} />
                            </td>
                            <td className={cn(tableCell, "whitespace-nowrap text-right text-[12px] text-black/45 tabular-nums dark:text-white/40")}>
                              {formatDate(payment.failed_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Phones */}
                  <ul className={cn("md:hidden", listDivider)}>
                    {paginatedPayments.map((payment) => (
                      <li key={payment.id} className="flex gap-3 px-4 py-3.5">
                        <Initials name={payment.customer_name || payment.email} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <p className="truncate text-[14px] font-medium text-black dark:text-white">
                              {payment.customer_name || payment.email.split("@")[0]}
                            </p>
                            <p className="shrink-0 text-[14px] font-semibold text-black tabular-nums dark:text-white">{naira(payment.amount)}</p>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-black/50 dark:text-white/45">
                            {payment.failure_reason || "Unknown"}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <PaymentStatus status={payment.status} />
                            <span className="text-[11px] text-black/40 tabular-nums dark:text-white/35">{formatDate(payment.failed_at)}</span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <Pager
                    page={currentPage}
                    pageCount={totalPages}
                    onPage={setCurrentPage}
                    total={filteredPayments.length}
                    pageSize={ITEMS_PER_PAGE}
                  />
                </>
              )}
            </Panel>
          ) : (
            <RecoveryView
              queue={retryQueue}
              loading={queueLoading}
              retryingId={retryingId}
              recoverable={recoverable}
              readyCount={readyToRetry.length}
              onRetry={handleRetry}
              onCheck={() => organization && fetchRetryQueue(organization)}
            />
          )}
        </div>
      </PageBody>
      <FloatingSupport />
    </SidebarInset>
  );
};

// ── Pieces ────────────────────────────────────────────────────────────────

function PaymentStatus({ status }: { status: string }) {
  if (status === "failed") return <StatusPill tone="critical">Failed</StatusPill>;
  if (status === "abandoned") return <StatusPill tone="neutral">Abandoned</StatusPill>;
  return <StatusPill tone="warning">{status.charAt(0).toUpperCase() + status.slice(1)}</StatusPill>;
}

function ReferenceChip({ reference }: { reference: string }) {
  const { copied, copy } = useCopy();
  return (
    <button
      type="button"
      onClick={() => copy(reference)}
      title="Copy reference"
      className="group inline-flex max-w-[170px] items-center gap-1.5 rounded-[6px] px-1.5 py-0.5 font-mono text-[11px] text-black/45 transition-colors hover:bg-black/[0.04] hover:text-black/75 dark:text-white/40 dark:hover:bg-white/[0.06] dark:hover:text-white/75"
    >
      <span className="truncate">{reference}</span>
      <CopyGlyph copied={copied} className={cn("h-3 w-3 transition-opacity", copied ? "text-accent opacity-100" : "opacity-0 group-hover:opacity-100")} />
    </button>
  );
}

interface FilterPopoverProps {
  count: number;
  plans: string[];
  plan: string;
  onPlan: (plan: string) => void;
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}

function FilterPopover({ count, plans, plan, onPlan, from, to, onFrom, onTo }: FilterPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className={cn(
            headerSecondaryButton,
            "relative w-8 px-0 data-[state=open]:bg-black/[0.04] sm:w-auto sm:px-3.5",
            count > 0 && "text-accent",
          )}
          aria-label="More filters"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Filters</span>
          {count > 0 && (
            <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
              {count}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(300px,calc(100vw-32px))] space-y-4 p-4">
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-black/55 dark:text-white/50">Plan</label>
          <Select value={plan} onValueChange={onPlan}>
            <SelectTrigger className="h-9 rounded-[10px] border-none bg-black/[0.05] text-[13px] dark:bg-white/[0.08]">
              <SelectValue placeholder="All plans" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All plans</SelectItem>
              {plans.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <label htmlFor="failed-from" className="text-[12px] font-medium text-black/55 dark:text-white/50">
              From
            </label>
            <input id="failed-from" type="date" value={from} max={to || undefined} onChange={(e) => onFrom(e.target.value)} className={fieldClass} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="failed-to" className="text-[12px] font-medium text-black/55 dark:text-white/50">
              To
            </label>
            <input id="failed-to" type="date" value={to} min={from || undefined} onChange={(e) => onTo(e.target.value)} className={fieldClass} />
          </div>
        </div>
        {count > 0 && (
          <button
            onClick={() => {
              onPlan("all");
              onFrom("");
              onTo("");
            }}
            className="w-full rounded-[10px] py-2 text-[13px] font-medium text-accent transition-colors hover:bg-accent/[0.06]"
          >
            Reset
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

interface RecoveryViewProps {
  queue: RetryQueueItem[];
  loading: boolean;
  retryingId: string | null;
  recoverable: number;
  readyCount: number;
  onRetry: (subscriberId: string, queueItemId: string) => void;
  onCheck: () => void;
}

function RecoveryView({ queue, loading, retryingId, recoverable, readyCount, onRetry, onCheck }: RecoveryViewProps) {
  if (loading && queue.length === 0) {
    return (
      <Panel>
        <div className="flex flex-col items-center py-16">
          <Loader2 className="mb-3 h-5 w-5 animate-spin text-black/30 dark:text-white/30" />
          <p className="text-[13px] text-black/45 dark:text-white/40">Checking for recoverable payments…</p>
        </div>
      </Panel>
    );
  }

  if (queue.length === 0) {
    return (
      <Panel>
        <EmptyState
          icon={CheckCircle2}
          tone="positive"
          title="Nothing to recover"
          description="Every subscriber is in good standing. Failed renewals that can be retried will appear here."
          action={
            <button onClick={onCheck} className={headerSecondaryButton}>
              <RefreshCw className="h-3.5 w-3.5" /> Check again
            </button>
          }
        />
      </Panel>
    );
  }

  const needsCard = queue.filter((item) => !item.has_authorization).length;

  return (
    <div className="space-y-3">
      <Panel>
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-accent/10 text-accent">
              <RotateCcw className="h-[18px] w-[18px]" strokeWidth={2.2} />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-black dark:text-white">Recover failed renewals</p>
              <p className="mt-0.5 max-w-md text-[12px] leading-relaxed text-black/45 dark:text-white/45">
                Charge a subscriber's saved card again. Each renewal can be retried up to {MAX_RETRIES} times.
              </p>
            </div>
          </div>
          <div className="flex gap-6 pl-[54px] sm:pl-0 sm:text-right">
            <div>
              <p className="text-[20px] font-semibold leading-none tracking-[-0.02em] text-black tabular-nums dark:text-white">{naira(recoverable)}</p>
              <p className="mt-1 text-[11px] text-black/45 dark:text-white/40">{readyCount} ready to retry</p>
            </div>
            {needsCard > 0 && (
              <div>
                <p className="text-[20px] font-semibold leading-none tracking-[-0.02em] text-black/40 tabular-nums dark:text-white/40">{needsCard}</p>
                <p className="mt-1 text-[11px] text-black/45 dark:text-white/40">No saved card</p>
              </div>
            )}
          </div>
        </div>
      </Panel>

      <Panel>
        <ul className={cn("stagger-rows", listDivider)}>
          {queue.map((item) => {
            const subscriberId = item.subscriber_id || item.id;
            const exhausted = item.retry_count >= MAX_RETRIES;
            const retrying = retryingId === item.id;
            const canRetry = item.has_authorization && !exhausted;
            return (
              <li key={item.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-3 px-4 py-4 sm:px-5 md:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_auto_auto] md:gap-x-5">
                <Initials name={item.customer_name || item.email} />

                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium text-black dark:text-white">{item.customer_name || item.email.split("@")[0]}</p>
                  <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                    {item.plan_name} · <span className="tabular-nums">{naira(item.amount)}</span>
                  </p>
                </div>

                {/* Reason and last attempt: second line on phones */}
                <div className="col-span-2 col-start-2 min-w-0 md:col-span-1 md:col-start-auto">
                  <p className="truncate text-[12px] text-black/55 dark:text-white/50" title={item.failure_reason || undefined}>
                    {item.failure_reason || "Unknown reason"}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-black/35 dark:text-white/35">
                    <History className="h-3 w-3" />
                    {item.last_retry_at ? `Last tried ${formatDate(item.last_retry_at)}` : `Failed ${formatDate(item.payment_failed_at)}`}
                  </p>
                </div>

                <div className="col-span-2 col-start-2 row-start-3 flex items-center gap-3 md:col-span-1 md:col-start-auto md:row-start-auto">
                  <AttemptMeter count={item.retry_count || 0} />
                  {!item.has_authorization ? (
                    <StatusPill tone="neutral">No saved card</StatusPill>
                  ) : exhausted ? (
                    <StatusPill tone="critical">Limit reached</StatusPill>
                  ) : (
                    <StatusPill tone="accent">Ready</StatusPill>
                  )}
                </div>

                <div className="col-start-3 row-start-1 md:col-start-auto md:row-start-auto">
                  <button
                    onClick={() => onRetry(subscriberId, item.id)}
                    disabled={retrying || !canRetry}
                    className={cn(rowPrimaryButton, "min-w-[76px]")}
                  >
                    {retrying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CreditCard className="h-3.5 w-3.5" />}
                    {retrying ? "Retrying" : "Retry"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}

/** Three short bars, one per allowed attempt */
function AttemptMeter({ count }: { count: number }) {
  return (
    <span className="flex items-center gap-2" title={`${count} of ${MAX_RETRIES} attempts used`}>
      <span className="flex gap-[3px]" aria-hidden="true">
        {Array.from({ length: MAX_RETRIES }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 w-3.5 rounded-full transition-colors duration-300",
              i < count ? (count >= MAX_RETRIES ? "bg-red-500" : "bg-amber-500") : "bg-black/10 dark:bg-white/15",
            )}
          />
        ))}
      </span>
      <span className="text-[11px] text-black/45 tabular-nums dark:text-white/40">
        {count}/{MAX_RETRIES}
      </span>
    </span>
  );
}

export default DashboardFailedPayments;
