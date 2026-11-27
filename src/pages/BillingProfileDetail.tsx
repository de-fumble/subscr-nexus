import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Hash,
  History,
  Loader2,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useOrgRole } from "@/hooks/useOrgRole";
import { cn } from "@/lib/utils";
import { APPLE_FONT, card, pageInner } from "@/lib/appleLayout";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SubscriberAvatar } from "@/components/SubscriberAvatar";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { SegmentedControl } from "@/components/SegmentedControl";
import { formatNairaCompact } from "@/components/charts/chartKit";
import {
  CopyGlyph,
  primaryActionClass,
  secondaryActionClass,
  sheetDescriptionClass,
  sheetFieldClass,
  sheetLabelClass,
  sheetTitleClass,
  useCopy,
} from "@/components/payments/paymentKit";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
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

type DetailTab = "subscriptions" | "payments" | "revenue";

const DETAIL_TABS = [
  { value: "subscriptions", label: "Subscriptions" },
  { value: "payments", label: "Payments" },
  { value: "revenue", label: "Revenue" },
] as const;

/** Payments shown at first, and added by each "Show more" */
const PAYMENTS_PAGE = 20;

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const isSuccessful = (status: string) => {
  const s = status.toLowerCase();
  return s === "success" || s === "successful";
};

const headerButton =
  "flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full text-[12px] font-medium transition-[background-color,color,opacity,transform] duration-150 ease-apple active:scale-95 disabled:pointer-events-none disabled:opacity-40";
const headerIconButton = cn(
  headerButton,
  "w-8 text-black/50 hover:bg-black/[0.06] hover:text-black/80 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white/80",
);
const headerSecondaryButton = cn(
  headerButton,
  "px-3.5 bg-white text-black shadow-[0_1px_2px_rgba(0,0,0,0.05),0_0_0_0.5px_rgba(0,0,0,0.08)] hover:bg-white/70 dark:bg-white/10 dark:text-white dark:shadow-none",
);
const rowActionButton =
  "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-[background-color,color,transform] duration-150 ease-apple active:scale-95 disabled:pointer-events-none disabled:opacity-50";

interface BillingProfile {
  id: string;
  profile_number: string | null;
  email: string;
  full_name: string | null;
  phone_number: string | null;
  created_at: string;
}
 
 interface Plan {
   id: string;
   subscriber_id: string;
   name: string;
   amount: number;
   interval: string;
   status: string;
   created_at: string;
   next_payment_date: string | null;
   paystack_subscription_code: string | null;
 }
 
 interface Transaction {
   id: string;
   amount: number;
   status: string;
   paystack_reference: string;
   created_at: string;
   paid_at: string | null;
   plan_name: string;
 }
 
 interface Organization {
   id: string;
   org_name: string;
   email: string;
   logo_url?: string | null;
   paystack_connected?: boolean | null;
 }
 
 export default function BillingProfileDetail() {
   const { profileId } = useParams<{ profileId: string }>();
   const navigate = useNavigate();
   const [loading, setLoading] = useState(true);
   const [profile, setProfile] = useState<BillingProfile | null>(null);
   const [plans, setPlans] = useState<Plan[]>([]);
   const [transactions, setTransactions] = useState<Transaction[]>([]);
   const [organization, setOrganization] = useState<Organization | null>(null);
   const [userEmail, setUserEmail] = useState<string | undefined>();
   const [totalSpend, setTotalSpend] = useState(0);
   const [spendByPlan, setSpendByPlan] = useState<Record<string, number>>({});
   const [isEditing, setIsEditing] = useState(false);
   const [editName, setEditName] = useState("");
   const [editPhone, setEditPhone] = useState("");
   const [saving, setSaving] = useState(false);
   const [cancellingSubscription, setCancellingSubscription] = useState<string | null>(null);
   const [retryingPayment, setRetryingPayment] = useState<string | null>(null);
   const [refreshing, setRefreshing] = useState(false);
   const [tab, setTab] = useState<DetailTab>("subscriptions");
   const [paymentQuery, setPaymentQuery] = useState("");
   const [visiblePayments, setVisiblePayments] = useState(PAYMENTS_PAGE);
   // The plan outlives the open flag so the dialog's text holds while it animates closed
   const [cancelPlan, setCancelPlan] = useState<Plan | null>(null);
   const [cancelPlanOpen, setCancelPlanOpen] = useState(false);
   const [cancelAllOpen, setCancelAllOpen] = useState(false);
   const [cancellingAll, setCancellingAll] = useState(false);
   const { role, canAccessSettings, canWrite } = useOrgRole();

   const successRate = useMemo(() => {
     if (transactions.length === 0) return 100;
     const successful = transactions.filter(tx => tx.status.toLowerCase() === "success" || tx.status.toLowerCase() === "successful").length;
     return Math.round((successful / transactions.length) * 100);
   }, [transactions]);
 
   useEffect(() => {
     if (profileId) {
       fetchProfileData();
     }
   }, [profileId]);
 
   /** `silent` refreshes in place, without swapping the page for its skeleton */
   const fetchProfileData = async (silent = false) => {
     if (!silent) setLoading(true);
     try {
       const { data: { user } } = await supabase.auth.getUser();
 
       if (!user) {
         navigate("/auth");
         return;
       }
 
       setUserEmail(user.email);
 
       // Get organization
       let orgData = null;
       let orgId = null;
 
       const { data: ownedOrg } = await supabase
         .from("organizations")
         .select("id, org_name, email, logo_url, paystack_connected")
         .eq("user_id", user.id)
         .maybeSingle();
 
       if (ownedOrg) {
         orgData = ownedOrg;
         orgId = ownedOrg.id;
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
             .select("id, org_name, email, logo_url, paystack_connected")
             .eq("id", membership.org_id)
             .maybeSingle();
 
           orgData = memberOrg;
         }
       }
 
       setOrganization(orgData);
 
       if (!orgId) {
         toast.error("Organization not found");
         navigate("/dashboard");
         return;
       }
 
       // Fetch billing profile
       const { data: profileData, error: profileError } = await supabase
         .from("billing_profiles")
         .select("*")
         .eq("id", profileId)
         .single();
 
       if (profileError) throw profileError;
       setProfile(profileData);
       setEditName(profileData.full_name || "");
       setEditPhone(profileData.phone_number || "");
 
       // Fetch plans (subscribers) for this email in this org
       const { data: subscribers, error: subError } = await supabase
         .from("subscribers")
         .select(`
           id,
           status,
           amount,
           created_at,
           next_payment_date,
           paystack_subscription_code,
           subscription_plans!inner (
             id,
             name,
             interval,
             org_id
           )
         `)
         .eq("email", profileData.email)
         .eq("subscription_plans.org_id", orgId);
 
       if (subError) throw subError;
 
        const formattedPlans: Plan[] = (subscribers || []).map((s: any) => ({
          id: s.subscription_plans.id,
          subscriber_id: s.id,
          name: s.subscription_plans.name,
          amount: s.amount / 100,
          interval: s.subscription_plans.interval,
         status: s.status,
         created_at: s.created_at,
         next_payment_date: s.next_payment_date,
         paystack_subscription_code: s.paystack_subscription_code,
       }));
 
       setPlans(formattedPlans);
 
        // Fetch transactions from local database instead of relying on external API
        let localTxns: Transaction[] = [];
        let calcTotalSpend = 0;
        const calcSpendByPlan: Record<string, number> = {};

        // 1. Fetch subscription transactions
        const subscriberIds = formattedPlans.map((p) => p.subscriber_id);
        if (subscriberIds.length > 0) {
          const { data: subTxns, error: subTxError } = await supabase
            .from("transactions")
            .select("*")
            .in("subscriber_id", subscriberIds);

          if (!subTxError && subTxns) {
            subTxns.forEach((tx) => {
              const plan = formattedPlans.find((p) => p.subscriber_id === tx.subscriber_id);
              const planName = plan?.name || "Subscription Payment";
              const amount = Number(tx.amount) / 100; // transactions from paystack are in Kobo
              
              localTxns.push({
                id: tx.id,
                amount,
                status: tx.status,
                paystack_reference: tx.paystack_reference || tx.id,
                created_at: tx.created_at,
                paid_at: tx.paid_at || tx.created_at,
                plan_name: planName,
              });

              if (tx.status === "success" || tx.status === "Successful") {
                calcTotalSpend += amount;
                calcSpendByPlan[planName] = (calcSpendByPlan[planName] || 0) + amount;
              }
            });
            
            // Fix webhook race condition: inject the initial subscription payment if missing
            formattedPlans.forEach((plan) => {
              // Check if there is already a transaction for this plan near its creation date
              const planCreatedAt = new Date(plan.created_at).getTime();
              const hasInitialTransaction = localTxns.some(t => 
                t.plan_name === plan.name && 
                Math.abs(new Date(t.created_at).getTime() - planCreatedAt) < 86400000 // within 24 hours
              );

              if (!hasInitialTransaction && (plan.status === "active" || plan.status === "cancelled")) {
                 // The initial payment is confirmed by the active subscriber state
                 const amount = plan.amount; // Already in Naira in formattedPlans
                 localTxns.push({
                   id: `init-${plan.subscriber_id}`,
                   amount,
                   status: "success",
                   paystack_reference: plan.paystack_subscription_code || `sub-${plan.subscriber_id}`,
                   created_at: plan.created_at,
                   paid_at: plan.created_at,
                   plan_name: plan.name,
                 });
                 calcTotalSpend += amount;
                 calcSpendByPlan[plan.name] = (calcSpendByPlan[plan.name] || 0) + amount;
              }
            });
          }
        }

        // 2. Fetch one-time payment transactions (Already in Naira)
        const { data: otpTxns, error: otpTxError } = await supabase
          .from("one_time_payment_transactions")
          .select("*, one_time_payments(name)")
          .eq("payer_email", profileData.email);

        if (!otpTxError && otpTxns) {
          otpTxns.forEach((tx) => {
            const planName = tx.one_time_payments?.name || "Standard Payment";
            const amount = Number(tx.amount); // Already Naira
            
            localTxns.push({
              id: tx.id,
              amount,
              status: "success",
              paystack_reference: tx.paystack_reference || tx.id,
              created_at: tx.created_at,
              paid_at: tx.paid_at || tx.created_at,
              plan_name: planName,
            });

            calcTotalSpend += amount;
            calcSpendByPlan[planName] = (calcSpendByPlan[planName] || 0) + amount;
          });
        }

        // 3. Fetch direct one-time payments (Already in Naira)
        const { data: directOtp, error: directOtpError } = await supabase
          .from("one_time_payments")
          .select("*")
          .eq("org_id", orgId)
          .eq("is_paid", true)
          .eq("paid_by_email", profileData.email);

        if (!directOtpError && directOtp) {
          directOtp.forEach((tx) => {
            // Avoid duplicates
            if (!localTxns.find((t) => t.paystack_reference === tx.paystack_reference)) {
              const planName = tx.name || "Standard Payment";
              const amount = Number(tx.amount); // Already Naira
              
              localTxns.push({
                id: tx.id,
                amount,
                status: "success",
                paystack_reference: tx.paystack_reference || tx.id,
                created_at: tx.created_at,
                paid_at: tx.paid_at || tx.created_at,
                plan_name: planName,
              });

              calcTotalSpend += amount;
              calcSpendByPlan[planName] = (calcSpendByPlan[planName] || 0) + amount;
            }
          });
        }

        // Sort by date descending
        localTxns.sort(
          (a, b) => new Date(b.paid_at || b.created_at).getTime() - new Date(a.paid_at || a.created_at).getTime()
        );

        setTransactions(localTxns);
        setTotalSpend(calcTotalSpend);
        setSpendByPlan(calcSpendByPlan);
        
     } catch (error: any) {
       console.error("Error fetching profile data:", error);
       toast.error(error.message || "Failed to load profile");
       if (!silent) navigate("/dashboard/billing-profiles");
     } finally {
       setLoading(false);
     }
   };
 
   const handleSaveProfile = async () => {
     if (!profile) return;
     setSaving(true);
 
     try {
       const { error } = await supabase
         .from("billing_profiles")
         .update({
           full_name: editName || null,
           phone_number: editPhone || null,
         })
         .eq("id", profile.id);
 
       if (error) throw error;
 
       setProfile({ ...profile, full_name: editName || null, phone_number: editPhone || null });
       setIsEditing(false);
       toast.success("Profile updated successfully");
     } catch (error: any) {
       console.error("Error updating profile:", error);
       toast.error(error.message || "Failed to update profile");
     } finally {
       setSaving(false);
     }
   };
 
   const handleCancelSubscription = async (subscriberId: string, subscriptionCode: string | null) => {
     if (!subscriptionCode) {
       toast.error("No subscription code found");
       return;
     }
 
     setCancellingSubscription(subscriberId);
 
     try {
       const { data, error } = await supabase.functions.invoke("cancel-subscription", {
         body: { subscription_code: subscriptionCode },
       });
 
       if (error) throw error;
       if (data.error) throw new Error(data.error);
 
       toast.success("Subscription cancelled successfully");
       fetchProfileData(true);
     } catch (error: any) {
       console.error("Error cancelling subscription:", error);
       toast.error(error.message || "Failed to cancel subscription");
     } finally {
       setCancellingSubscription(null);
     }
   };
 
   const handleCancelAllSubscriptions = async () => {
     const activePlans = plans.filter((p) => p.status === "active" && p.paystack_subscription_code);
 
     for (const plan of activePlans) {
       await handleCancelSubscription(plan.subscriber_id, plan.paystack_subscription_code);
     }
   };
 
   const handleRetryPayment = async (subscriberId: string) => {
     setRetryingPayment(subscriberId);
 
     try {
       const { data, error } = await supabase.functions.invoke("retry-failed-payments", {
         body: { subscriber_id: subscriberId },
       });
 
       if (error) throw error;
       if (data.error) throw new Error(data.error);
 
       toast.success("Payment retry initiated");
       fetchProfileData(true);
     } catch (error: any) {
       console.error("Error retrying payment:", error);
       toast.error(error.message || "Failed to retry payment");
     } finally {
       setRetryingPayment(null);
     }
   };
 
  const formatCurrency = (amount: number) => `₦${amount.toLocaleString()}`;

  const openEdit = () => {
    if (!profile) return;
    setEditName(profile.full_name || "");
    setEditPhone(profile.phone_number || "");
    setIsEditing(true);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchProfileData(true);
    setRefreshing(false);
  };

  const confirmCancelPlan = async () => {
    if (!cancelPlan) return;
    await handleCancelSubscription(cancelPlan.subscriber_id, cancelPlan.paystack_subscription_code);
    setCancelPlanOpen(false);
  };

  const confirmCancelAll = async () => {
    setCancellingAll(true);
    await handleCancelAllSubscriptions();
    setCancellingAll(false);
    setCancelAllOpen(false);
  };

  const header = (
    <header
      className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-1.5 border-b border-black/5 bg-[#f5f5f7]/80 px-3 backdrop-blur-xl backdrop-saturate-150 sm:gap-2 sm:px-4 dark:border-white/5 dark:bg-black/80"
      style={{ fontFamily: APPLE_FONT }}
    >
      <SidebarTrigger className="shrink-0 opacity-50 transition-opacity hover:opacity-100" />
      <button onClick={() => navigate("/dashboard/billing-profiles")} className={headerIconButton} aria-label="Back to billing profiles">
        <ChevronLeft className="h-[18px] w-[18px]" />
      </button>
      <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em] text-black dark:text-white">Billing Profile</h1>
      {canWrite && profile && (
        <button onClick={openEdit} className={headerSecondaryButton}>
          <Pencil className="h-3.5 w-3.5" /> Edit
        </button>
      )}
    </header>
  );

  if (loading) {
    return (
      <SidebarInset>
        {header}
        <PremiumLoader message="Loading billing profile..." />
      </SidebarInset>
    );
  }

  if (!profile) {
    return null;
  }

  const activePlansCount = plans.filter((p) => p.status === "active").length;
  const failedPayments = transactions.filter((tx) => !isSuccessful(tx.status)).length;
  const spendRows = Object.entries(spendByPlan).sort((a, b) => b[1] - a[1]);
  const paymentSearch = paymentQuery.trim().toLowerCase();
  const matchingPayments = paymentSearch
    ? transactions.filter(
        (tx) =>
          tx.plan_name.toLowerCase().includes(paymentSearch) ||
          tx.paystack_reference?.toLowerCase().includes(paymentSearch) ||
          tx.status.toLowerCase().includes(paymentSearch),
      )
    : transactions;
  const shownPayments = matchingPayments.slice(0, visiblePayments);
  const morePayments = matchingPayments.length - shownPayments.length;

  return (
    <SidebarInset className="flex-1 flex flex-col">
      {header}

      <main className="flex-1 overflow-auto bg-[#f5f5f7] dark:bg-black" style={{ fontFamily: APPLE_FONT }}>
        <div className={pageInner}>
          {/* ── Who this is ───────────────────────────────────────── */}
          <section className={cn(card, "p-5 sm:p-6")}>
            <div className="flex items-center gap-4">
              <SubscriberAvatar className="h-14 w-14 shrink-0 overflow-hidden rounded-[18px] ring-1 ring-black/[0.06] sm:h-16 sm:w-16" />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[20px] font-semibold tracking-[-0.02em] text-black sm:text-[24px] dark:text-white">
                  {profile.full_name || "Unnamed customer"}
                </h2>
                <p className="mt-0.5 truncate text-[13px] text-black/50 dark:text-white/45">{profile.email}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <MetaChip icon={Hash} label={profile.profile_number || profile.id.slice(0, 8)} copyValue={profile.profile_number || profile.id} copyLabel="Copy profile ID" />
              {profile.phone_number && <MetaChip icon={Phone} label={profile.phone_number} href={`tel:${profile.phone_number}`} />}
              <MetaChip icon={Calendar} label={`Joined ${formatDate(profile.created_at)}`} />
            </div>
          </section>

          {/* ── Figures ───────────────────────────────────────────── */}
          <div className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label="Lifetime value"
              value={<AnimatedNumber value={totalSpend} format={formatNairaCompact} />}
              detail={totalSpend >= 10_000 ? formatCurrency(totalSpend) : "All payments"}
            />
            <Kpi label="Subscriptions" value={<AnimatedNumber value={plans.length} />} detail={`${activePlansCount} active`} />
            <Kpi
              label="Success rate"
              value={<AnimatedNumber value={successRate} format={(v) => `${Math.round(v)}%`} />}
              detail={
                <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10" aria-hidden="true">
                  <span className="bar-grow block h-full rounded-full bg-emerald-500" style={{ width: `${successRate}%` }} />
                </span>
              }
            />
            <Kpi
              label="Payments"
              value={<AnimatedNumber value={transactions.length} />}
              detail={failedPayments > 0 ? `${failedPayments} failed` : "None failed"}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
            {/* ── Activity (first on phones) ─────────────────────── */}
            <div className="min-w-0 space-y-3 lg:order-2 lg:col-span-2">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <SegmentedControl<DetailTab> label="Profile section" value={tab} onChange={setTab} options={DETAIL_TABS} className="self-start" />
                {tab === "payments" && transactions.length > 5 && (
                  <div className="relative min-w-0 sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-black/35 dark:text-white/35" />
                    <input
                      type="search"
                      value={paymentQuery}
                      onChange={(e) => {
                        setPaymentQuery(e.target.value);
                        setVisiblePayments(PAYMENTS_PAGE);
                      }}
                      placeholder="Search payments"
                      aria-label="Search payments"
                      className="h-9 w-full rounded-full bg-white pl-8 pr-3 text-base text-black shadow-[0_1px_2px_rgba(0,0,0,0.04),0_0_0_0.5px_rgba(0,0,0,0.08)] outline-none transition-[box-shadow] duration-150 ease-apple placeholder:text-black/35 focus:shadow-[0_0_0_3px_hsl(var(--accent)/0.18),0_0_0_1px_hsl(var(--accent)/0.5)] sm:text-[13px] dark:bg-[#1c1c1e] dark:text-white"
                    />
                  </div>
                )}
              </div>

              <div key={tab} className={cn(card, "animate-rise-in overflow-hidden")}>
                {tab === "subscriptions" &&
                  (plans.length === 0 ? (
                    <PanelEmpty icon={CreditCard} title="No subscriptions" message="This customer hasn't subscribed to a plan yet." />
                  ) : (
                    <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                      {plans.map((plan) => {
                        const canRetry = canWrite && plan.status === "payment_failed";
                        const canCancel = canWrite && plan.status === "active" && !!plan.paystack_subscription_code;
                        return (
                          <li key={plan.subscriber_id} className="px-4 py-4 sm:px-5">
                            <div className="flex items-start gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent/10 text-accent">
                                <CreditCard className="h-4 w-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-3">
                                  <p className="truncate text-[14px] font-semibold text-black dark:text-white">{plan.name}</p>
                                  <p className="shrink-0 text-[14px] font-semibold text-black tabular-nums dark:text-white">{formatCurrency(plan.amount)}</p>
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-3">
                                  <p className="min-w-0 truncate text-[12px] text-black/45 dark:text-white/45">
                                    <span className="capitalize">{plan.interval}</span>
                                    {" · "}
                                    {plan.next_payment_date ? `Next bill ${formatDate(plan.next_payment_date)}` : "No next bill"}
                                  </p>
                                  <StatusPill status={plan.status} />
                                </div>
                                {(canRetry || canCancel) && (
                                  <div className="mt-3 flex flex-wrap gap-2">
                                    {canRetry && (
                                      <button
                                        onClick={() => handleRetryPayment(plan.subscriber_id)}
                                        disabled={retryingPayment === plan.subscriber_id}
                                        className={cn(rowActionButton, "bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400")}
                                      >
                                        {retryingPayment === plan.subscriber_id ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <RefreshCw className="h-3.5 w-3.5" />
                                        )}
                                        Retry payment
                                      </button>
                                    )}
                                    {canCancel && (
                                      <button
                                        onClick={() => {
                                          setCancelPlan(plan);
                                          setCancelPlanOpen(true);
                                        }}
                                        disabled={cancellingSubscription === plan.subscriber_id}
                                        className={cn(rowActionButton, "bg-black/[0.04] text-black/60 hover:bg-red-500/10 hover:text-red-600 dark:bg-white/[0.06] dark:text-white/60")}
                                      >
                                        {cancellingSubscription === plan.subscriber_id ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <XCircle className="h-3.5 w-3.5" />
                                        )}
                                        Cancel subscription
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ))}

                {tab === "payments" &&
                  (matchingPayments.length === 0 ? (
                    <PanelEmpty
                      icon={paymentSearch ? Search : History}
                      title={paymentSearch ? "No payments match" : "No payments yet"}
                      message={paymentSearch ? "Try a plan name or a reference." : "Every payment from this customer will appear here."}
                    />
                  ) : (
                    <>
                      <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                        {shownPayments.map((tx) => (
                          <PaymentRow key={tx.id} tx={tx} amount={formatCurrency(tx.amount)} />
                        ))}
                      </ul>
                      {morePayments > 0 && (
                        <button
                          onClick={() => setVisiblePayments((count) => count + PAYMENTS_PAGE)}
                          className="w-full border-t border-black/[0.05] py-3 text-[13px] font-medium text-accent transition-colors hover:bg-black/[0.02] dark:border-white/[0.06]"
                        >
                          Show {Math.min(PAYMENTS_PAGE, morePayments)} more
                        </button>
                      )}
                    </>
                  ))}

                {tab === "revenue" &&
                  (spendRows.length === 0 ? (
                    <PanelEmpty icon={Wallet} title="No revenue yet" message="A breakdown by plan appears once this customer has paid." />
                  ) : (
                    <>
                      <ul className="space-y-4 p-4 sm:p-5">
                        {spendRows.map(([planName, amount]) => {
                          const share = totalSpend > 0 ? amount / totalSpend : 0;
                          return (
                            <li key={planName}>
                              <div className="flex items-baseline justify-between gap-3">
                                <p className="truncate text-[13px] font-medium text-black dark:text-white">{planName}</p>
                                <p className="shrink-0 text-[13px] font-semibold text-black tabular-nums dark:text-white">
                                  {formatCurrency(amount)}
                                  <span className="ml-1.5 text-[11px] font-normal text-black/35 dark:text-white/35">{Math.round(share * 100)}%</span>
                                </p>
                              </div>
                              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/10" aria-hidden="true">
                                <div className="bar-grow h-full rounded-full bg-accent" style={{ width: `${Math.max(share * 100, 1.5)}%` }} />
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                      <div className="flex items-center justify-between border-t border-black/[0.05] px-4 py-3.5 sm:px-5 dark:border-white/[0.06]">
                        <p className="text-[13px] font-medium text-black/55 dark:text-white/50">Total</p>
                        <p className="text-[16px] font-semibold text-black tabular-nums dark:text-white">{formatCurrency(totalSpend)}</p>
                      </div>
                    </>
                  ))}
              </div>
            </div>

            {/* ── Details and actions ────────────────────────────── */}
            <div className="min-w-0 space-y-3 lg:order-1">
              <section className={cn(card, "overflow-hidden")}>
                <div className="flex items-center justify-between px-4 pb-1 pt-4 sm:px-5">
                  <h3 className="text-[13px] font-semibold text-black dark:text-white">Details</h3>
                  {canWrite && (
                    <button onClick={openEdit} className="text-[12px] font-medium text-accent hover:underline">
                      Edit
                    </button>
                  )}
                </div>
                <dl className="divide-y divide-black/[0.05] px-4 sm:px-5 dark:divide-white/[0.06]">
                  <DetailRow label="Name" value={profile.full_name || "—"} />
                  <DetailRow label="Email" value={profile.email} copyValue={profile.email} />
                  <DetailRow label="Phone" value={profile.phone_number || "—"} />
                  <DetailRow label="Profile ID" value={`#${profile.profile_number || "—"}`} copyValue={profile.profile_number || undefined} />
                  <DetailRow label="Reference" value={profile.id} copyValue={profile.id} mono />
                </dl>
              </section>

              {canWrite && (
                <section className={cn(card, "overflow-hidden")}>
                  <h3 className="px-4 pb-1 pt-4 text-[13px] font-semibold text-black sm:px-5 dark:text-white">Actions</h3>
                  <div className="p-1.5">
                    <ActionRow icon={RefreshCw} label="Refresh data" onClick={handleRefresh} busy={refreshing} />
                    <ActionRow icon={Mail} label="Email statement" onClick={() => toast.info("Statement generator is preparing...")} />
                    {activePlansCount > 0 && (
                      <ActionRow icon={XCircle} label="Cancel all subscriptions" onClick={() => setCancelAllOpen(true)} destructive />
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ── Edit ─────────────────────────────────────────────────── */}
      <Dialog open={isEditing} onOpenChange={(open) => !saving && setIsEditing(open)}>
        <DialogContent sheetOnMobile className="sm:max-w-[420px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
          <DialogTitle className={sheetTitleClass}>Edit profile</DialogTitle>
          <DialogDescription className={cn(sheetDescriptionClass, "truncate")}>{profile.email}</DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveProfile();
            }}
            className="mt-6 space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="profile-name" className={sheetLabelClass}>
                Full name
              </label>
              <input id="profile-name" value={editName} onChange={(e) => setEditName(e.target.value)} autoComplete="off" className={sheetFieldClass} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="profile-phone" className={sheetLabelClass}>
                Phone number
              </label>
              <input
                id="profile-phone"
                type="tel"
                inputMode="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                autoComplete="off"
                className={sheetFieldClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button type="button" onClick={() => setIsEditing(false)} disabled={saving} className={secondaryActionClass}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className={cn(primaryActionClass, "h-11 rounded-[12px] text-[14px]")}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Cancel one subscription ──────────────────────────────── */}
      <AlertDialog open={cancelPlanOpen} onOpenChange={(open) => !cancellingSubscription && setCancelPlanOpen(open)}>
        <AlertDialogContent className="sm:max-w-[400px]" style={{ fontFamily: APPLE_FONT }}>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[17px] tracking-[-0.01em]">Cancel {cancelPlan?.name}?</AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] leading-relaxed">
              Future billing stops, and service access ends at the end of the current billing cycle.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-2 gap-2 sm:gap-0">
            <AlertDialogCancel disabled={!!cancellingSubscription} className="h-11 rounded-[12px] sm:h-10">
              Keep subscription
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmCancelPlan();
              }}
              disabled={!!cancellingSubscription}
              className="h-11 rounded-[12px] bg-red-600 text-white hover:bg-red-600/90 sm:h-10"
            >
              {cancellingSubscription && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Cancel subscription
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Cancel everything ────────────────────────────────────── */}
      <AlertDialog open={cancelAllOpen} onOpenChange={(open) => !cancellingAll && setCancelAllOpen(open)}>
        <AlertDialogContent className="sm:max-w-[400px]" style={{ fontFamily: APPLE_FONT }}>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[17px] tracking-[-0.01em]">Cancel all subscriptions?</AlertDialogTitle>
            <AlertDialogDescription className="text-[13px] leading-relaxed">
              You are about to cancel{" "}
              <strong className="font-semibold text-black/75 dark:text-white/75">
                {activePlansCount} active subscription{activePlansCount === 1 ? "" : "s"}
              </strong>
              . This will stop all future billing immediately. This action is logged for compliance.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-2 gap-2 sm:gap-0">
            <AlertDialogCancel disabled={cancellingAll} className="h-11 rounded-[12px] sm:h-10">
              Keep them
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmCancelAll();
              }}
              disabled={cancellingAll}
              className="h-11 rounded-[12px] bg-red-600 text-white hover:bg-red-600/90 sm:h-10"
            >
              {cancellingAll && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Cancel all
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarInset>
  );
}

// ── Pieces ────────────────────────────────────────────────────────────────

function Kpi({ label, value, detail }: { label: string; value: React.ReactNode; detail: React.ReactNode }) {
  return (
    <div className={cn(card, "min-w-0 px-4 py-4 sm:px-5")}>
      <p className="mb-2.5 truncate text-[11px] font-medium uppercase tracking-[0.05em] text-black/45 dark:text-white/40">{label}</p>
      <p className="truncate text-[22px] font-semibold leading-none tracking-[-0.02em] text-black tabular-nums sm:text-[24px] dark:text-white">{value}</p>
      <div className="mt-1.5 truncate text-[11px] text-black/35 tabular-nums dark:text-white/35">{detail}</div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const s = status.toLowerCase();
  const tone =
    s === "active" || isSuccessful(s)
      ? "good"
      : s === "failed" || s === "payment_failed"
        ? "bad"
        : "neutral";
  const label = s === "active" ? "Active" : isSuccessful(s) ? "Paid" : s === "payment_failed" ? "Payment failed" : s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
        tone === "good" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        tone === "bad" && "bg-red-500/10 text-red-600 dark:text-red-400",
        tone === "neutral" && "bg-black/[0.05] text-black/50 dark:bg-white/[0.08] dark:text-white/50",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          tone === "good" && "bg-emerald-500",
          tone === "bad" && "bg-red-500",
          tone === "neutral" && "bg-black/25 dark:bg-white/30",
        )}
      />
      {label}
    </span>
  );
}

function MetaChip({
  icon: Icon,
  label,
  copyValue,
  copyLabel,
  href,
}: {
  icon: React.ElementType;
  label: string;
  copyValue?: string;
  copyLabel?: string;
  href?: string;
}) {
  const { copied, copy } = useCopy();
  const chip =
    "inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-black/[0.04] px-3 text-[12px] text-black/60 dark:bg-white/[0.06] dark:text-white/60";
  const interactive = "transition-[background-color,color,transform] duration-150 ease-apple hover:bg-black/[0.07] hover:text-black/80 active:scale-95";

  if (copyValue) {
    return (
      <button type="button" onClick={() => copy(copyValue)} className={cn(chip, interactive, copied && "bg-accent/10 text-accent")} aria-label={copyLabel}>
        <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" />
        <span className="truncate font-medium tabular-nums">{label}</span>
        <CopyGlyph copied={copied} className="h-3 w-3 opacity-60" />
      </button>
    );
  }
  if (href) {
    return (
      <a href={href} className={cn(chip, interactive)}>
        <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" />
        <span className="truncate">{label}</span>
      </a>
    );
  }
  return (
    <span className={chip}>
      <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" />
      <span className="truncate">{label}</span>
    </span>
  );
}

function DetailRow({ label, value, copyValue, mono }: { label: string; value: string; copyValue?: string; mono?: boolean }) {
  const { copied, copy } = useCopy();
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-[13px] text-black/45 dark:text-white/45">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1">
        <span className={cn("truncate text-right text-[13px] font-medium text-black dark:text-white", mono && "font-mono text-[11px] font-normal text-black/55 dark:text-white/55")} title={value}>
          {value}
        </span>
        {copyValue && (
          <button
            type="button"
            onClick={() => copy(copyValue)}
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-[background-color,color] duration-150",
              copied ? "text-accent" : "text-black/30 hover:bg-black/5 hover:text-black/60 dark:text-white/30 dark:hover:text-white/60",
            )}
            aria-label={`Copy ${label.toLowerCase()}`}
          >
            <CopyGlyph copied={copied} className="h-3.5 w-3.5" />
          </button>
        )}
      </dd>
    </div>
  );
}

function ActionRow({
  icon: Icon,
  label,
  onClick,
  busy,
  destructive,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  busy?: boolean;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={cn(
        "flex h-11 w-full items-center gap-3 rounded-[10px] px-2.5 text-left text-[13px] font-medium transition-[background-color,transform] duration-150 ease-apple active:scale-[0.99] disabled:opacity-60",
        destructive ? "text-red-600 hover:bg-red-500/[0.07] dark:text-red-400" : "text-black/80 hover:bg-black/[0.04] dark:text-white/80 dark:hover:bg-white/[0.06]",
      )}
    >
      <span
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px]",
          destructive ? "bg-red-500/10" : "bg-black/[0.05] dark:bg-white/[0.08]",
        )}
      >
        <Icon className={cn("h-3.5 w-3.5", busy && "animate-spin")} />
      </span>
      <span className="flex-1 truncate">{label}</span>
      {!destructive && <ChevronRight className="h-4 w-4 text-black/20 dark:text-white/25" />}
    </button>
  );
}

function PaymentRow({ tx, amount }: { tx: Transaction; amount: string }) {
  const { copied, copy } = useCopy();
  const ok = isSuccessful(tx.status);
  const when = new Date(tx.paid_at || tx.created_at);
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
          ok ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-red-500/10 text-red-500",
        )}
      >
        {ok ? <Check className="h-4 w-4" strokeWidth={2.5} /> : <X className="h-4 w-4" strokeWidth={2.5} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium text-black dark:text-white">{tx.plan_name}</p>
        <p className="mt-0.5 truncate text-[12px] text-black/40 tabular-nums dark:text-white/40">
          {formatDate(when.toISOString())} · {when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
          {!ok && <span className="text-red-500"> · Failed</span>}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <p className={cn("text-[14px] font-semibold tabular-nums", ok ? "text-black dark:text-white" : "text-black/40 dark:text-white/40")}>{amount}</p>
        {tx.paystack_reference && (
          <button
            type="button"
            onClick={() => copy(tx.paystack_reference)}
            className={cn(
              "mt-0.5 inline-flex max-w-[120px] items-center gap-1 text-[11px] transition-colors duration-150 sm:max-w-[180px]",
              copied ? "text-accent" : "text-black/35 hover:text-black/60 dark:text-white/35 dark:hover:text-white/60",
            )}
            title={tx.paystack_reference}
            aria-label="Copy payment reference"
          >
            <span className="truncate font-mono">{tx.paystack_reference}</span>
            <CopyGlyph copied={copied} className="h-3 w-3" />
          </button>
        )}
      </div>
    </li>
  );
}

function PanelEmpty({ icon: Icon, title, message }: { icon: React.ElementType; title: string; message: string }) {
  return (
    <div className="px-6 py-14 text-center">
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/[0.04] dark:bg-white/[0.06]">
        <Icon className="h-5 w-5 text-black/30 dark:text-white/30" />
      </div>
      <p className="text-[14px] font-semibold text-black dark:text-white">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-[12px] leading-relaxed text-black/40 dark:text-white/40">{message}</p>
    </div>
  );
}
