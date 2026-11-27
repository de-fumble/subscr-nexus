import { useEffect, useState } from "react";
import { PremiumLoader } from "@/components/PremiumLoader";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Users, Search, RefreshCw, Loader2, ChevronRight, CloudDownload } from "lucide-react";
import { useOrgRole } from "@/hooks/useOrgRole";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { FloatingSupport } from "@/components/FloatingSupport";
import { SubscriberAvatar } from "@/components/SubscriberAvatar";
import { APPLE_FONT, card, pageInner, thCell, trRow, tdCell, tableDivider } from "@/lib/appleLayout";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { SegmentedControl } from "@/components/SegmentedControl";
import { CopyGlyph } from "@/components/payments/paymentKit";
import { useMediaQuery } from "@/hooks/use-media-query";

interface BillingProfile {
  id: string;
  profile_number: string | null;
  email: string;
  full_name: string | null;
  phone_number: string | null;
  created_at: string;
  total_paid: number;
  active_plans_count: number;
  latest_payment_status: string | null;
  latest_payment_date: string | null;
}

type ProfileFilter = "all" | "active" | "inactive";

const PROFILE_FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
] as const;

const formatShortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const headerButton =
  "flex h-8 items-center justify-center gap-1.5 rounded-full text-[12px] font-medium transition-[background-color,color,opacity,transform] duration-150 ease-apple active:scale-95 disabled:pointer-events-none disabled:opacity-40";
const headerIconButton = cn(
  headerButton,
  "w-8 text-black/50 hover:bg-black/[0.06] hover:text-black/80 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white/80",
);
const headerPrimaryButton = cn(headerButton, "px-3 bg-black text-white hover:bg-black/80 sm:px-3.5 dark:bg-white dark:text-black dark:hover:bg-white/85");

interface Organization {
  id: string;
  org_name: string;
  email: string;
  logo_url?: string | null;
}

export default function DashboardBillingProfiles() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [profiles, setProfiles] = useState<BillingProfile[]>([]);
  const [filteredProfiles, setFilteredProfiles] = useState<BillingProfile[]>([]);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const { role, canAccessSettings } = useOrgRole();
  // Only one layout is mounted: the avatar artwork uses fixed SVG ids, and a hidden
  // copy earlier in the page would leave the visible ones without their gradients
  const wide = useMediaQuery("(min-width: 1024px)");

  useEffect(() => {
    fetchBillingProfiles();
  }, []);

  useEffect(() => {
    filterProfiles();
  }, [searchQuery, statusFilter, profiles]);

  const filterProfiles = () => {
    let filtered = [...profiles];

    // Apply search filter
     if (searchQuery) {
       const query = searchQuery.toLowerCase();
       filtered = filtered.filter(
         (p) =>
           p.email.toLowerCase().includes(query) ||
           (p.profile_number && p.profile_number.includes(query)) ||
           (p.full_name && p.full_name.toLowerCase().includes(query))
       );
     }

    // Apply status filter
    if (statusFilter === "active") {
      filtered = filtered.filter((p) => p.active_plans_count > 0);
    } else if (statusFilter === "inactive") {
      filtered = filtered.filter((p) => p.active_plans_count === 0);
    }

    setFilteredProfiles(filtered);
  };

  const fetchBillingProfiles = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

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
        .select("id, org_name, email, logo_url")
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
            .select("id, org_name, email, logo_url")
            .eq("id", membership.org_id)
            .maybeSingle();

          orgData = memberOrg;
        }
      }

      setOrganization(orgData);

      if (!orgId) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      // Fetch billing profiles linked to this organization
       const { data: profileLinks, error: linksError } = await supabase
         .from("billing_profile_organizations")
         .select(`
           billing_profile_id,
           total_paid,
           billing_profiles!inner (
             id,
             profile_number,
             email,
             full_name,
             phone_number,
             created_at
           )
         `)
         .eq("org_id", orgId);

      if (linksError) throw linksError;

      // Pre-fetch all required data to prevent N+1 queries
      const emails = profileLinks?.map(link => (link.billing_profiles as any).email) || [];

      // 1. All subscribers for this org
      const { data: allSubscribers } = await supabase
        .from("subscribers")
        .select("id, status, email, amount, created_at, paystack_subscription_code, subscription_plans!inner(org_id)")
        .eq("subscription_plans.org_id", orgId);

      const subscriberIds = allSubscribers?.map(s => s.id) || [];

      // 2. All transactions for these subscribers
      const { data: allSubTxns } = subscriberIds.length > 0 
        ? await supabase.from("transactions").select("*").in("subscriber_id", subscriberIds)
        : { data: [] };

      // 3. All one_time_payment_transactions for these emails
      const { data: allOtpTxns } = emails.length > 0 
        ? await supabase.from("one_time_payment_transactions").select("*").in("payer_email", emails)
        : { data: [] };

      // 4. All direct one_time_payments for these emails
      const { data: allDirectOtp } = emails.length > 0
        ? await supabase.from("one_time_payments").select("*").eq("org_id", orgId).eq("is_paid", true).in("paid_by_email", emails)
        : { data: [] };

      const enrichedProfiles: BillingProfile[] = [];

      for (const link of profileLinks || []) {
        const profile = link.billing_profiles as any;
        let totalSpend = 0;
        let latestTx: any = null;
        const profileTxns: any[] = [];

        // Find matching subscribers
        const profileSubscribers = allSubscribers?.filter(s => s.email === profile.email) || [];
        const activePlans = profileSubscribers.filter(s => s.status === "active").length;

        // Map subscription transactions
        profileSubscribers.forEach(sub => {
          // Find standard webhook transactions
          const txns = allSubTxns?.filter(tx => tx.subscriber_id === sub.id) || [];
          
          txns.forEach(tx => {
            const amount = Number(tx.amount) / 100;
            profileTxns.push({
              ...tx,
              amount,
              normalized_date: new Date(tx.paid_at || tx.created_at).getTime()
            });
            if (tx.status === "success" || tx.status === "Successful") {
              totalSpend += amount;
            }
          });

          // Fix webhook race condition: inject initial subscription payment if skipped
          const planCreatedAt = new Date(sub.created_at).getTime();
          const hasInitialTx = txns.some(t => Math.abs(new Date(t.created_at).getTime() - planCreatedAt) < 86400000);

          if (!hasInitialTx && (sub.status === "active" || sub.status === "cancelled")) {
            const initAmount = Number(sub.amount) / 100; // Sub amount in Kobo too
            profileTxns.push({
              id: `init-${sub.id}`,
              status: "success",
              amount: initAmount,
              paid_at: sub.created_at,
              created_at: sub.created_at,
              normalized_date: planCreatedAt
            });
            totalSpend += initAmount;
          }
        });

        // Map one time payment transactions
        const otpTxns = allOtpTxns?.filter(tx => tx.payer_email === profile.email) || [];
        otpTxns.forEach(tx => {
          const amount = Number(tx.amount);
          profileTxns.push({
            ...tx,
            amount,
            status: "success",
            normalized_date: new Date(tx.paid_at || tx.created_at).getTime()
          });
          totalSpend += amount;
        });

        // Map direct one time payments
        const directOtp = allDirectOtp?.filter(tx => tx.paid_by_email === profile.email) || [];
        directOtp.forEach(tx => {
          // Avoid duplicates by reference
          if (!profileTxns.some(t => t.paystack_reference === tx.paystack_reference)) {
            const amount = Number(tx.amount);
            profileTxns.push({
              ...tx,
              amount,
              status: "success",
              normalized_date: new Date(tx.paid_at || tx.created_at).getTime()
            });
            totalSpend += amount;
          }
        });

        // Sort to find the latest payment
        profileTxns.sort((a, b) => b.normalized_date - a.normalized_date);
        
        if (profileTxns.length > 0) {
          latestTx = profileTxns[0];
        }

         enrichedProfiles.push({
           id: profile.id,
           profile_number: profile.profile_number,
           email: profile.email,
           full_name: profile.full_name,
           phone_number: profile.phone_number,
           created_at: profile.created_at,
           total_paid: totalSpend,
           active_plans_count: activePlans,
           latest_payment_status: latestTx ? latestTx.status : null,
           latest_payment_date: latestTx ? (latestTx.paid_at || latestTx.created_at) : null,
         });
      }

      setProfiles(enrichedProfiles);
    } catch (error: any) {
      console.error("Error fetching billing profiles:", error);
      toast.error(error.message || "Failed to load billing profiles");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const copyToClipboard = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

   const formatCurrency = (amount: number) => {
     return `₦${amount.toLocaleString()}`;
   };

   const handleSyncFromPaystack = async () => {
     setSyncing(true);
     try {
       // Refresh session to ensure JWT is not expired before calling edge function
       const { data: refreshData, error: sessionError } = await supabase.auth.refreshSession();
       if (sessionError || !refreshData.session) {
         toast.error("Your session has expired. Please sign in again.");
         return;
       }

       const { data, error } = await supabase.functions.invoke("sync-billing-profiles");

       if (error) throw error;
       if (data?.error) throw new Error(data.error);

       const summary = data?.summary;
       toast.success(
         `Synced! ${summary?.profiles_created || 0} profiles created, ${summary?.unique_emails || 0} subscribers found.`
       );

       // Refresh the list
       await fetchBillingProfiles(true);
     } catch (error: any) {
       console.error("Error syncing billing profiles:", error);
       toast.error(error.message || "Failed to sync from Paystack");
     } finally {
       setSyncing(false);
     }
   };

  const openProfile = (profileId: string) => navigate(`/dashboard/billing-profiles/${profileId}`);
  const hasFilters = searchQuery.trim() !== "" || statusFilter !== "all";
  const activeCount = filteredProfiles.filter((p) => p.active_plans_count > 0).length;
  const inactiveCount = filteredProfiles.length - activeCount;

  const header = (
    <header
      className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-black/5 bg-[#f5f5f7]/80 px-3 backdrop-blur-xl backdrop-saturate-150 sm:gap-3 sm:px-4 dark:border-white/5 dark:bg-black/80"
      style={{ fontFamily: APPLE_FONT }}
    >
      <SidebarTrigger className="shrink-0 opacity-50 transition-opacity hover:opacity-100" />
      <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em] text-black dark:text-white">Billing Profiles</h1>
      {!loading && (
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => fetchBillingProfiles(true)}
            disabled={refreshing}
            className={headerIconButton}
            aria-label="Refresh"
            title="Refresh"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
          </button>
          <button onClick={handleSyncFromPaystack} disabled={syncing} className={headerPrimaryButton} title="Import customers from Paystack">
            {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CloudDownload className="h-3.5 w-3.5" />}
            {syncing ? (
              <span>Syncing</span>
            ) : (
              <>
                <span className="sm:hidden">Sync</span>
                <span className="hidden sm:inline">Sync from Paystack</span>
              </>
            )}
          </button>
        </div>
      )}
    </header>
  );

  if (loading) {
    return (
      <SidebarInset>
        {header}
        <PremiumLoader message="Loading billing profiles..." />
        <FloatingSupport />
      </SidebarInset>
    );
  }

  return (
    <SidebarInset className="flex-1 flex flex-col">
      {header}

      <main className="flex-1 overflow-auto bg-[#f5f5f7] dark:bg-black" style={{ fontFamily: APPLE_FONT }}>
        <div className={pageInner}>
          {/* ── Summary ───────────────────────────────────────────── */}
          <div className="stagger-rows grid grid-cols-3 gap-2 sm:gap-3">
            <SummaryTile label="Profiles" value={profiles.length} detail={hasFilters ? `${filteredProfiles.length} shown` : "All customers"} />
            <SummaryTile label="Active" value={activeCount} detail="With plans" dot="bg-emerald-500" />
            <SummaryTile label="Inactive" value={inactiveCount} detail="No plans" dot="bg-black/20 dark:bg-white/25" />
          </div>

          {/* ── Search and filter ─────────────────────────────────── */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 sm:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-black/35 dark:text-white/35" />
              <input
                type="search"
                placeholder="Search name, email or profile ID"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search billing profiles"
                className="h-10 w-full rounded-full bg-white pl-9 pr-4 text-base text-black shadow-[0_1px_2px_rgba(0,0,0,0.04),0_0_0_0.5px_rgba(0,0,0,0.08)] outline-none transition-[box-shadow] duration-150 ease-apple placeholder:text-black/35 focus:shadow-[0_0_0_3px_hsl(var(--accent)/0.18),0_0_0_1px_hsl(var(--accent)/0.5)] sm:h-9 sm:text-[13px] dark:bg-[#1c1c1e] dark:text-white dark:placeholder:text-white/35"
              />
            </div>
            <SegmentedControl<ProfileFilter>
              label="Show profiles"
              value={statusFilter as ProfileFilter}
              onChange={setStatusFilter}
              options={PROFILE_FILTERS}
              className="self-start sm:self-auto"
            />
          </div>

          {/* ── Profiles ──────────────────────────────────────────── */}
          <div className={cn(card, "overflow-hidden")}>
            {filteredProfiles.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/[0.04] dark:bg-white/[0.06]">
                  {hasFilters ? <Search className="h-[18px] w-[18px] text-black/30 dark:text-white/30" /> : <Users className="h-5 w-5 text-black/30 dark:text-white/30" />}
                </div>
                <p className="text-[14px] font-semibold text-black dark:text-white">
                  {hasFilters ? "No profiles match" : "No billing profiles yet"}
                </p>
                <p className="mx-auto mt-1 max-w-xs text-[12px] leading-relaxed text-black/40 dark:text-white/40">
                  {hasFilters
                    ? "Try a different name, email or profile ID."
                    : "Profiles are created automatically when customers pay. Sync to import existing Paystack customers."}
                </p>
                {hasFilters && (
                  <button
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("all");
                    }}
                    className="mt-3 text-[13px] font-medium text-accent hover:underline"
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Phones and tablets: a list that reads at any width */}
                {!wide && (
                <ul className="stagger-rows divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {filteredProfiles.map((profile) => (
                    <li key={profile.id}>
                      <button
                        onClick={() => openProfile(profile.id)}
                        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-black/[0.02] active:bg-black/[0.045] sm:px-5 dark:hover:bg-white/[0.03] dark:active:bg-white/[0.06]"
                      >
                        <SubscriberAvatar className="h-10 w-10 shrink-0 overflow-hidden rounded-[12px]" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <p className="truncate text-[14px] font-medium text-black dark:text-white">{profile.full_name || profile.email}</p>
                            <p className="shrink-0 text-[14px] font-semibold text-black tabular-nums dark:text-white">{formatCurrency(profile.total_paid)}</p>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-3">
                            <p className="truncate text-[12px] text-black/40 dark:text-white/40">
                              {profile.full_name ? profile.email : `#${profile.profile_number || "—"}`}
                            </p>
                            <PlansCount count={profile.active_plans_count} />
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-black/20 dark:text-white/25" />
                      </button>
                    </li>
                  ))}
                </ul>
                )}

                {/* Wide screens: the full table */}
                {wide && (
                <div>
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-black/5 dark:border-white/5">
                        <th className={thCell}>Customer</th>
                        <th className={thCell}>Profile ID</th>
                        <th className={thCell}>Active plans</th>
                        <th className={`${thCell} text-right`}>Total paid</th>
                        <th className={thCell}>Latest payment</th>
                        <th className="w-10" aria-hidden="true" />
                      </tr>
                    </thead>
                    <tbody className={tableDivider}>
                      {filteredProfiles.map((profile) => (
                        <tr
                          key={profile.id}
                          tabIndex={0}
                          onClick={() => openProfile(profile.id)}
                          onKeyDown={(e) => {
                            if (e.target !== e.currentTarget) return;
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              openProfile(profile.id);
                            }
                          }}
                          className={cn(trRow, "group cursor-pointer outline-none focus-visible:bg-accent/[0.05]")}
                        >
                          <td className={tdCell}>
                            <div className="flex min-w-0 items-center gap-3">
                              <SubscriberAvatar className="h-8 w-8 shrink-0 overflow-hidden rounded-[10px]" />
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium text-black dark:text-white">{profile.full_name || "—"}</p>
                                <p className="truncate text-[11px] text-black/40 dark:text-white/40">{profile.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className={tdCell}>
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <code className="rounded-[6px] bg-black/[0.04] px-1.5 py-0.5 text-[11px] text-black/60 dark:bg-white/[0.06] dark:text-white/60">
                                #{profile.profile_number || "—"}
                              </code>
                              <button
                                onClick={() => copyToClipboard(profile.profile_number || profile.id)}
                                className="flex h-6 w-6 items-center justify-center rounded-full text-black/30 opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-black/5 hover:text-black/60 focus-visible:opacity-100 group-hover:opacity-100 dark:text-white/30 dark:hover:text-white/60"
                                aria-label="Copy profile ID"
                              >
                                <CopyGlyph copied={copiedId === (profile.profile_number || profile.id)} className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                          <td className={tdCell}>
                            <PlansCount count={profile.active_plans_count} />
                          </td>
                          <td className={`${tdCell} text-right text-[13px] font-semibold text-black tabular-nums dark:text-white`}>
                            {formatCurrency(profile.total_paid)}
                          </td>
                          <td className={tdCell}>
                            {profile.latest_payment_date ? (
                              <div className="flex flex-col gap-0.5">
                                <PaymentStatus status={profile.latest_payment_status} />
                                <span className="text-[11px] text-black/35 dark:text-white/35">{formatShortDate(profile.latest_payment_date)}</span>
                              </div>
                            ) : (
                              <span className="text-[12px] text-black/25 dark:text-white/25">—</span>
                            )}
                          </td>
                          <td className="pr-4 text-right">
                            <ChevronRight className="ml-auto h-4 w-4 text-black/20 transition-transform duration-200 ease-apple group-hover:translate-x-0.5 dark:text-white/25" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                )}
              </>
            )}
          </div>
        </div>
        <FloatingSupport />
      </main>
    </SidebarInset>
  );
}

// ── Pieces ────────────────────────────────────────────────────────────────

function SummaryTile({ label, value, detail, dot }: { label: string; value: number; detail: string; dot?: string }) {
  return (
    <div className={cn(card, "min-w-0 px-3.5 py-3.5 sm:px-5 sm:py-4")}>
      <p className="mb-2 flex items-center gap-1.5 truncate text-[11px] font-medium uppercase tracking-[0.05em] text-black/45 dark:text-white/40">
        {dot && <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dot)} />}
        {label}
      </p>
      <p className="text-[22px] font-semibold leading-none tracking-[-0.02em] text-black tabular-nums sm:text-[24px] dark:text-white">
        <AnimatedNumber value={value} />
      </p>
      <p className="mt-1.5 truncate text-[11px] text-black/35 dark:text-white/35">{detail}</p>
    </div>
  );
}

function PlansCount({ count }: { count: number }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 text-[12px] tabular-nums",
        count > 0 ? "text-black/60 dark:text-white/60" : "text-black/30 dark:text-white/30",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", count > 0 ? "bg-emerald-500" : "bg-black/15 dark:bg-white/20")} />
      {count > 0 ? `${count} active` : "No plans"}
    </span>
  );
}

function PaymentStatus({ status }: { status: string | null }) {
  const paid = status === "success" || status === "Successful";
  const label = paid ? "Paid" : status ? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ") : "—";
  return <span className={cn("text-[12px] font-medium", paid ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>{label}</span>;
}
