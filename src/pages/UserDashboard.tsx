import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Search,
  Building2,
  LogOut,
  Loader2,
  Receipt,
  User,
  RotateCcw,
  Home,
  Bell,
  ChevronRight,
  AlertTriangle,
  Lightbulb,
  MessageSquarePlus,
  Eye,
  EyeOff,
  Zap
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usePersistedFlag } from "@/hooks/usePersistedFlag";
import { RefundRequestDialog } from "@/components/RefundRequestDialog";
import { AutomatePaymentDialog } from "@/components/AutomatePaymentDialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

import { PremiumLoader, PremiumSpinner } from "@/components/PremiumLoader";
interface Subscription {
  id: string;
  plan_name: string;
  org_name: string;
  org_logo: string | null;
  amount: number;
  currency: string;
  next_payment_date: string | null;
  status: string;
}

const UserDashboard = () => {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  // Remembered on this device until the user shows the figures again
  const [hideFigures, setHideFigures] = usePersistedFlag("recurra_hide_figures_user", false);
  const showBalance = !hideFigures;

  // Subscriptions state
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loadingSubscriptions, setLoadingSubscriptions] = useState(false);

  // Feature suggestion state
  const [featureSuggestion, setFeatureSuggestion] = useState("");
  const [submittingFeature, setSubmittingFeature] = useState(false);
  const [featureDialogOpen, setFeatureDialogOpen] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      const userType = session.user.user_metadata?.user_type;
      if (userType !== "user") {
        navigate("/dashboard");
        return;
      }

      setUser(session.user);
      setLoading(false);
      fetchUserSubscriptions(session.user.email);
    };

    checkAuth();
  }, [navigate]);

  const fetchUserSubscriptions = async (email: string) => {
    if (!email) return;
    setLoadingSubscriptions(true);
    try {
      const { data, error } = await supabase
        .from("subscribers")
        .select(`
          id,
          amount,
          status,
          next_payment_date,
          subscription_plans (
            name,
            currency,
            org_id
          )
        `)
        .eq("email", email)
        .in("status", ["active", "non-renewing"]);

      if (error) throw error;

      // Organisation names and logos come from the public profile view; subscribers
      // can't read the organisations table itself
      const orgIds = [...new Set((data || []).map((sub) => sub.subscription_plans?.org_id).filter(Boolean))] as string[];
      const { data: profiles } = orgIds.length
        ? await supabase.from("organization_profiles").select("id, org_name, logo_url").in("id", orgIds)
        : { data: [] };
      const profileById = new Map((profiles || []).map((p) => [p.id, p]));

      const mapped = (data || []).map((sub: any) => ({
        id: sub.id,
        plan_name: sub.subscription_plans?.name || "Unknown Plan",
        org_name: profileById.get(sub.subscription_plans?.org_id)?.org_name || "Unknown Org",
        org_logo: profileById.get(sub.subscription_plans?.org_id)?.logo_url || null,
        amount: sub.amount,
        currency: sub.subscription_plans?.currency || "NGN",
        next_payment_date: sub.next_payment_date,
        status: sub.status,
      }));

      setSubscriptions(mapped);
    } catch (error) {
      console.error("Error fetching subscriptions:", error);
    } finally {
      setLoadingSubscriptions(false);
    }
  };

  const submitFeatureSuggestion = async () => {
    if (!featureSuggestion.trim()) {
      toast.error("Please enter your feature suggestion");
      return;
    }

    setSubmittingFeature(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      toast.success("Thank you! Your suggestion has been submitted.");
      setFeatureSuggestion("");
      setFeatureDialogOpen(false);
    } catch (error) {
      toast.error("Failed to submit suggestion");
    } finally {
      setSubmittingFeature(false);
    }
  };

  const { signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
  };

  const getDaysUntilBilling = (nextPaymentDate: string | null) => {
    if (!nextPaymentDate) return null;
    const next = new Date(nextPaymentDate);
    const now = new Date();
    const diffTime = next.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const userName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "User";

  if (loading) {
    return (
      <PremiumLoader />
    );
  }

  const formatAmount = (amount: number, currency: string) =>
    `${currency === "NGN" ? "₦" : `${currency} `}${amount.toLocaleString()}`;

  const navItems = [
    { label: "Home", icon: Home, onClick: undefined as (() => void) | undefined, active: true },
    { label: "Search", icon: Search, onClick: () => navigate("/find-organizations"), active: false },
    { label: "Verify", icon: Receipt, onClick: () => navigate("/verify-transaction"), active: false },
    { label: "Me", icon: User, onClick: () => navigate("/user-settings"), active: false },
  ];

  // Sections rise in one after another on first paint
  const enter = (step: number) => ({
    className: "animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out fill-mode-both",
    style: { animationDelay: `${step * 70}ms` },
  });

  const panel = "rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
  const sectionLabel = "text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400";
  const actionTile =
    "group flex w-full flex-col items-center gap-2.5 rounded-xl p-2 sm:p-3 text-center transition-colors duration-200 hover:bg-slate-50 active:scale-[0.97] active:transition-transform";
  const actionIcon =
    "flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition-colors duration-200 group-hover:bg-accent/10 group-hover:text-accent";
  const supportRow =
    "group flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors duration-200 hover:bg-slate-50";

  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:pb-10">
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative shrink-0">
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200">
                {user?.user_metadata?.avatar_url ? (
                  <img src={user.user_metadata.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <User className="h-5 w-5 text-slate-500" />
                )}
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Hi,</p>
              <p className="truncate text-sm font-semibold capitalize text-slate-900">{userName}</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Same destinations as the mobile bottom bar */}
            <nav className="mr-2 hidden items-center gap-1 md:flex">
              {navItems.map((item) => (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={`rounded-full px-3.5 py-2 text-sm font-medium transition-colors duration-200 ${
                    item.active ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <Button variant="ghost" size="icon" className="relative rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900">
              <Bell className="h-5 w-5" />
              {subscriptions.length > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-foreground ring-2 ring-white">
                  {subscriptions.length}
                </span>
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-4 px-4 py-5 sm:px-6 sm:py-8 lg:grid-cols-3 lg:gap-6">
        {/* Summary */}
        <section
          style={enter(0).style}
          className={`relative overflow-hidden rounded-2xl bg-[#011b33] p-5 text-white shadow-lg shadow-slate-900/10 sm:p-7 lg:col-span-2 ${enter(0).className}`}
        >
          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-accent/25 blur-3xl" />
          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-medium text-white/70">Active subscriptions</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={showBalance ? "Hide count" : "Show count"}
                className="h-7 w-7 rounded-full text-white/60 hover:bg-white/10 hover:text-white"
                onClick={() => setHideFigures(!hideFigures)}
              >
                {showBalance ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => document.getElementById("subscriptions")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="group -mr-2 gap-1 rounded-full text-sm text-white/70 hover:bg-white/10 hover:text-white"
            >
              View all
              <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Button>
          </div>
          <p className="relative mt-5 text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl">
            {showBalance ? subscriptions.length : "••"}
          </p>
          <p className="relative mt-2 text-sm text-white/60">Organizations</p>
        </section>

        {/* Quick actions */}
        <section style={enter(1).style} className={`${panel} p-4 sm:p-5 lg:row-span-1 ${enter(1).className}`}>
          <h2 className={`${sectionLabel} mb-3 px-1`}>Quick actions</h2>
          <div className="grid grid-cols-4 gap-1 lg:grid-cols-2 lg:gap-2">
            <button onClick={() => navigate("/find-organizations")} className={actionTile}>
              <span className={actionIcon}>
                <Building2 className="h-5 w-5" />
              </span>
              <span className="text-xs font-medium text-slate-700">Find orgs</span>
            </button>

            <button onClick={() => navigate("/verify-transaction")} className={actionTile}>
              <span className={actionIcon}>
                <Receipt className="h-5 w-5" />
              </span>
              <span className="text-xs font-medium text-slate-700">Verify</span>
            </button>

            <RefundRequestDialog userEmail={user?.email || ""}>
              <button className={actionTile}>
                <span className={actionIcon}>
                  <RotateCcw className="h-5 w-5" />
                </span>
                <span className="text-xs font-medium text-slate-700">Refund</span>
              </button>
            </RefundRequestDialog>

            <AutomatePaymentDialog>
              <button className={actionTile}>
                <span className={actionIcon}>
                  <Zap className="h-5 w-5" />
                </span>
                <span className="text-xs font-medium text-slate-700">Automate</span>
              </button>
            </AutomatePaymentDialog>
          </div>
        </section>

        {/* Subscriptions */}
        <section
          id="subscriptions"
          style={enter(2).style}
          className={`scroll-mt-24 lg:col-span-2 ${enter(2).className}`}
        >
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className={sectionLabel}>Your subscriptions</h2>
            <span className="text-xs font-medium text-slate-400">{subscriptions.length} active</span>
          </div>

          {loadingSubscriptions ? (
            <div className={`${panel} flex items-center justify-center p-10`}>
              <PremiumSpinner className="h-6 w-6" />
            </div>
          ) : subscriptions.length > 0 ? (
            <ul className={`${panel} divide-y divide-slate-100 overflow-hidden`}>
              {subscriptions.map((sub) => {
                const daysUntil = getDaysUntilBilling(sub.next_payment_date);
                return (
                  <li key={sub.id} className="flex items-center gap-3 px-4 py-3.5 transition-colors duration-200 hover:bg-slate-50/70 sm:px-5 sm:py-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200/70">
                      {sub.org_logo ? (
                        <img src={sub.org_logo} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Building2 className="h-5 w-5 text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{sub.plan_name}</p>
                      <p className="truncate text-xs text-slate-500">{sub.org_name}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums text-slate-900">
                        {formatAmount(sub.amount, sub.currency)}
                      </p>
                      {daysUntil !== null && (
                        <span
                          className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            daysUntil <= 3 ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {daysUntil <= 0 ? "Due today" : `${daysUntil}d left`}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className={`${panel} px-6 py-10 text-center`}>
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                <Building2 className="h-5 w-5 text-slate-400" />
              </div>
              <p className="text-sm text-slate-500">No active subscriptions</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4 rounded-full border-slate-200 px-4"
                onClick={() => navigate("/find-organizations")}
              >
                Find organizations
              </Button>
            </div>
          )}
        </section>

        {/* Support */}
        <section style={enter(3).style} className={`lg:self-start ${enter(3).className}`}>
          <h2 className={`${sectionLabel} mb-3 px-1`}>Support</h2>
          <div className={`${panel} divide-y divide-slate-100 overflow-hidden`}>
            <RefundRequestDialog userEmail={user?.email || ""}>
              <button className={supportRow}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <span className="flex-1 text-sm font-medium text-slate-800">Report issue</span>
                <ChevronRight className="h-4 w-4 text-slate-300 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-slate-400" />
              </button>
            </RefundRequestDialog>

            <Dialog open={featureDialogOpen} onOpenChange={setFeatureDialogOpen}>
              <DialogTrigger asChild>
                <button className={supportRow}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <Lightbulb className="h-4 w-4" />
                  </span>
                  <span className="flex-1 text-sm font-medium text-slate-800">Suggest feature</span>
                  <ChevronRight className="h-4 w-4 text-slate-300 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-slate-400" />
                </button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <MessageSquarePlus className="h-5 w-5 text-accent" />
                    Suggest a feature
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <div className="space-y-2">
                    <Label>Your suggestion</Label>
                    <Textarea
                      placeholder="Tell us what feature you'd like to see..."
                      value={featureSuggestion}
                      onChange={(e) => setFeatureSuggestion(e.target.value)}
                      rows={4}
                    />
                  </div>
                  <Button
                    onClick={submitFeatureSuggestion}
                    disabled={submittingFeature || !featureSuggestion.trim()}
                    className="w-full"
                  >
                    {submittingFeature ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Submit suggestion"
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </section>
      </main>

      {/* Bottom navigation, mobile only */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200/70 bg-white/90 backdrop-blur-xl md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {navItems.map((item) => (
            <button
              key={item.label}
              onClick={item.onClick}
              className={`flex min-w-[64px] flex-col items-center gap-1 rounded-xl px-3 py-1.5 transition-colors duration-200 active:scale-95 ${
                item.active ? "text-accent" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <item.icon className="h-5 w-5" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default UserDashboard;
