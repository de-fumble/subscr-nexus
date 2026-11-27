import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, CreditCard, Building2, Shield, Lock, ChevronRight, CheckCircle2 } from "lucide-react";
import { PremiumLoader } from "@/components/PremiumLoader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Organization {
  id: string;
  org_name: string;
  email: string;
  logo_url?: string | null;
}

interface SubscriptionPlan {
  id: string;
  name: string;
  description: string | null;
  price: number;
  interval: string;
  currency: string;
  category: string | null;
  features?: string[] | null;
}

interface OneTimePayment {
  id: string;
  name: string;
  description: string | null;
  amount: number;
  currency: string;
  features?: string[] | null;
}

const INTERVAL_MAP: Record<string, string> = {
  daily: "day", weekly: "week", monthly: "month",
  quarterly: "quarter", annually: "year",
};

const BILLED_LABEL: Record<string, string> = {
  daily: "Billed daily", weekly: "Billed weekly", monthly: "Billed monthly",
  quarterly: "Billed quarterly", annually: "Billed annually",
};

// Cards rise in one after another once the data has loaded
const cardEnter = (index: number) => ({
  className: "animate-in fade-in slide-in-from-bottom-3 duration-500 ease-out fill-mode-both",
  style: { animationDelay: `${120 + index * 70}ms` },
});

const PlansHub = () => {
  const { orgId } = useParams<{ orgId: string }>();
  const navigate = useNavigate();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [oneTimePayments, setOneTimePayments] = useState<OneTimePayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (orgId) fetchPlansHubData();
  }, [orgId]);

  const fetchPlansHubData = async () => {
    try {
      const { data: orgData, error: orgError } = await supabase
        .from("organizations").select("id, org_name, email, logo_url").eq("id", orgId).single();
      if (orgError || !orgData) { setError("Organization not found"); setLoading(false); return; }
      setOrganization(orgData);

      // The two lists don't depend on each other, so fetch them together
      const [{ data: plansData }, { data: paymentsData }] = await Promise.all([
        supabase
          .from("subscription_plans")
          .select("id, name, description, price, interval, currency, category, features")
          .eq("org_id", orgId).eq("is_active", true).order("price", { ascending: true }),
        supabase
          .from("one_time_payments")
          .select("id, name, description, amount, currency, features")
          .eq("org_id", orgId).eq("is_active", true).or("is_quick_payment.is.null,is_quick_payment.eq.false")
          .order("amount", { ascending: true }),
      ]);
      setPlans(plansData || []);
      setOneTimePayments(paymentsData || []);

    } catch {
      setError("We couldn't load these plans. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <PremiumLoader message="Loading plans" />;

  if (error || !organization) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center bg-white p-8 sm:p-10 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200 max-w-sm w-full animate-in fade-in zoom-in-95 duration-500">
          <div className="mx-auto mb-6 h-14 w-14 rounded-2xl bg-slate-100 flex items-center justify-center">
            <Building2 className="h-7 w-7 text-slate-400" />
          </div>
          <h2 className="text-lg font-medium text-slate-900 mb-2">Plans not found</h2>
          <p className="text-sm text-slate-500 mb-8 leading-relaxed">{error || "We couldn't find plans for this organization."}</p>
          <Button onClick={() => navigate("/")} className="w-full h-11 rounded-xl text-sm font-medium">Return home</Button>
        </div>
      </div>
    );
  }

  const hasPlans = plans.length > 0;
  const hasPayments = oneTimePayments.length > 0;
  const formatCurrency = (val: number, currency: string) =>
    `${currency === "NGN" ? "₦" : currency}${val.toLocaleString()}`;

  const defaultTab = hasPlans ? "subscriptions" : "payments";

  return (
    <div className="h-[100dvh] bg-white sm:bg-slate-50/80 flex items-center justify-center sm:p-6 md:p-8 font-sans relative overflow-hidden">
      
      {/* Subtle ambient backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden hidden sm:block">
        <div className="absolute top-0 left-1/4 w-[50%] h-[50%] rounded-full bg-accent/5 blur-[100px]" />
        <div className="absolute bottom-0 right-1/4 w-[40%] h-[40%] rounded-full bg-blue-400/5 blur-[80px]" />
      </div>

      {/* Full screen on phones, a centred card from sm up */}
      <div className="w-full max-w-5xl h-full sm:h-auto sm:max-h-[90dvh] bg-white sm:rounded-[2rem] sm:shadow-2xl sm:shadow-slate-200/60 sm:border sm:border-slate-200/80 overflow-hidden relative z-10 flex flex-col animate-in fade-in duration-500 ease-out">
        
        {/* Header - Stays sticky at top of modal */}
        <header className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 bg-white/90 backdrop-blur-md z-20 flex justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {organization.logo_url ? (
              <img
                src={organization.logo_url}
                alt={organization.org_name}
                className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-slate-100"
              />
            ) : (
              <div className="h-8 w-8 shrink-0 rounded-lg bg-slate-900 flex items-center justify-center">
                <span className="text-sm font-medium text-white">
                  {organization.org_name.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
            <h1 className="text-sm font-medium text-slate-900 truncate">{organization.org_name}</h1>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-xs font-medium text-slate-500">
            <Lock className="h-3 w-3" />
            <span>Secure checkout</span>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto overscroll-contain premium-scrollbar px-4 py-8 sm:p-10 relative">
          
          <div className="text-center mb-8 sm:mb-10 max-w-xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out fill-mode-both">
            <Badge className="mb-4 px-3 py-1 bg-accent/10 hover:bg-accent/10 text-accent font-medium uppercase tracking-widest text-[10px] border-none shadow-none rounded-full">
              {hasPlans && hasPayments ? "Plans and payments" : hasPlans ? "Subscription plans" : "One-time payments"}
            </Badge>
            <h2 className="text-[1.75rem] sm:text-4xl font-medium text-slate-900 tracking-tight mb-3 sm:mb-4 leading-tight">
              Choose your plan
            </h2>
            <p className="text-sm sm:text-base text-slate-500 leading-relaxed">
              Pick the option that suits you. Payments are processed securely through Paystack.
            </p>
          </div>

          {!hasPlans && !hasPayments ? (
            <div className="flex items-center justify-center py-10">
              <div className="text-center max-w-sm w-full">
                <div className="h-16 w-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-slate-100">
                  <CreditCard className="h-8 w-8 text-slate-300" />
                </div>
                <h3 className="text-lg font-medium text-slate-900 mb-1">No products available</h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  This organization hasn't published any plans yet.
                </p>
              </div>
            </div>
          ) : (
            <Tabs defaultValue={defaultTab} className="w-full">
              {hasPlans && hasPayments && (
                <div className="flex justify-center mb-8 sm:mb-10">
                  <div className="inline-flex items-center p-1 bg-slate-50 border border-slate-200 rounded-xl">
                    <TabsList className="bg-transparent h-auto p-0 border-none">
                      <TabsTrigger 
                        value="subscriptions" 
                        className="px-5 py-2 rounded-lg text-sm font-medium data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 transition-all duration-300"
                      >
                        Subscriptions
                      </TabsTrigger>
                      <TabsTrigger 
                        value="payments" 
                        className="px-5 py-2 rounded-lg text-sm font-medium data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 transition-all duration-300"
                      >
                        One-time
                      </TabsTrigger>
                    </TabsList>
                  </div>
                </div>
              )}

              <TabsContent value="subscriptions" className="m-0 focus-visible:outline-none">
                <div className={`grid gap-4 sm:gap-5 ${plans.length === 1 ? "max-w-sm mx-auto" : plans.length === 2 ? "sm:grid-cols-2 max-w-2xl mx-auto" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
                  {plans.map((plan, index) => {
                    const isFeatured = plans.length >= 3 && index === Math.floor(plans.length / 2);
                    
                    return (
                      <div
                        key={plan.id}
                        style={cardEnter(index).style}
                        className={`relative flex flex-col rounded-3xl transition-[box-shadow,background-color,border-color] duration-300 group ${cardEnter(index).className} ${
                          isFeatured
                            ? "bg-white border-2 border-accent shadow-xl shadow-accent/10 z-10"
                            : "bg-slate-50/50 border border-slate-200 hover:bg-white hover:shadow-lg hover:shadow-slate-200/70 hover:border-slate-300 z-0"
                        }`}
                      >
                        <div className="p-5 sm:p-8 flex-1 flex flex-col">
                          <div className="mb-5">
                            <div className="flex justify-between items-start gap-3 mb-3">
                              <h3 className="text-xl font-medium text-slate-900 min-w-0 break-words">{plan.name}</h3>
                              {plan.category && (
                                <span className={`inline-block shrink-0 text-[10px] font-medium uppercase tracking-widest px-2 py-0.5 rounded-md ${isFeatured ? 'bg-accent/10 text-accent' : 'bg-slate-200 text-slate-500'}`}>
                                  {plan.category}
                                </span>
                              )}
                            </div>
                            {plan.description && (
                              <p className="text-sm text-slate-500 leading-relaxed">{plan.description}</p>
                            )}
                          </div>

                          <div className="mb-6 flex flex-wrap items-baseline gap-x-1">
                            <span className="text-3xl sm:text-4xl font-medium tracking-tight text-slate-900 tabular-nums">
                              {formatCurrency(plan.price, plan.currency)}
                            </span>
                            <span className="text-sm font-medium text-slate-400">
                              /{INTERVAL_MAP[plan.interval] || plan.interval}
                            </span>
                          </div>

                          <ul className="space-y-3 mb-8 flex-1">
                            {plan.features?.map((feat, i) => (
                              <li key={`custom-${i}`} className="flex items-start gap-3">
                                <span className={`flex-none flex items-center justify-center h-5 w-5 rounded-full ${isFeatured ? "bg-accent/10 text-accent" : "bg-accent/5 text-accent"}`}>
                                  <CheckCircle2 className="h-4 w-4" />
                                </span>
                                <span className="text-sm font-medium text-slate-900">{feat}</span>
                              </li>
                            ))}
                            {[
                              BILLED_LABEL[plan.interval] || `Billed ${plan.interval}`,
                              "Cancel anytime",
                              "Instant activation"
                            ].map((feat, i) => (
                              <li key={`static-${i}`} className="flex items-start gap-3">
                                <span className={`flex-none flex items-center justify-center h-5 w-5 rounded-full ${isFeatured ? "bg-accent/10 text-accent" : "bg-slate-200/50 text-slate-400"}`}>
                                  <Check className="h-3 w-3 stroke-[3]" />
                                </span>
                                <span className="text-sm font-medium text-slate-700">{feat}</span>
                              </li>
                            ))}
                          </ul>

                          <Button
                            onClick={() => navigate(`/subscribe/${plan.id}`)}
                            className={`w-full h-12 rounded-xl text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                              isFeatured
                                ? "bg-accent text-accent-foreground hover:bg-accent/90 shadow-md shadow-accent/20"
                                : "bg-slate-900 text-white hover:bg-slate-800"
                            }`}
                          >
                            Select plan
                            <ChevronRight className="h-4 w-4 ml-1 opacity-70 transition-transform duration-200 group-hover:translate-x-0.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </TabsContent>

              <TabsContent value="payments" className="m-0 focus-visible:outline-none">
                <div className={`grid gap-4 sm:gap-5 ${oneTimePayments.length === 1 ? "max-w-sm mx-auto" : oneTimePayments.length === 2 ? "sm:grid-cols-2 max-w-2xl mx-auto" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
                  {oneTimePayments.map((payment, index) => (
                    <div
                      key={payment.id}
                      style={cardEnter(index).style}
                      className={`flex flex-col rounded-3xl bg-slate-50/50 border border-slate-200 hover:bg-white hover:shadow-lg hover:shadow-slate-200/70 hover:border-slate-300 transition-[box-shadow,background-color,border-color] duration-300 ${cardEnter(index).className}`}
                    >
                      <div className="p-5 sm:p-8 flex-1 flex flex-col">
                        <div className="mb-5">
                          <span className="inline-block text-[10px] font-medium uppercase tracking-widest mb-3 px-2 py-0.5 rounded-md bg-slate-200 text-slate-500">
                            One-time
                          </span>
                          <h3 className="text-xl font-medium text-slate-900">{payment.name}</h3>
                          {payment.description && (
                            <p className="text-sm text-slate-500 mt-2 leading-relaxed">{payment.description}</p>
                          )}
                        </div>

                        <div className="mb-6 flex flex-wrap items-baseline gap-x-1">
                          <span className="text-3xl sm:text-4xl font-medium tracking-tight text-slate-900 tabular-nums">
                            {formatCurrency(payment.amount, payment.currency)}
                          </span>
                        </div>

                        <ul className="space-y-3 mb-8 flex-1">
                          {payment.features?.map((feat, i) => (
                            <li key={`custom-${i}`} className="flex items-start gap-3">
                              <span className="flex-none flex items-center justify-center h-5 w-5 rounded-full bg-accent/10 text-accent">
                                <CheckCircle2 className="h-4 w-4" />
                              </span>
                              <span className="text-sm font-medium text-slate-900">{feat}</span>
                            </li>
                          ))}
                          {[
                            "Single payment",
                            "No recurring charges",
                            "Secure checkout"
                          ].map((feat, i) => (
                            <li key={`static-${i}`} className="flex items-start gap-3">
                              <span className="flex-none flex items-center justify-center h-5 w-5 rounded-full bg-slate-200/50 text-slate-400">
                                <Check className="h-3 w-3 stroke-[3]" />
                              </span>
                              <span className="text-sm font-medium text-slate-700">{feat}</span>
                            </li>
                          ))}
                        </ul>

                        <Button
                          onClick={() => navigate(`/pay/${payment.id}`)}
                          variant="outline"
                          className="w-full h-12 rounded-xl text-sm font-medium border-slate-200 bg-white text-slate-900 hover:bg-slate-50 transition-all duration-200 active:scale-[0.98]"
                        >
                          <CreditCard className="h-4 w-4 mr-2 opacity-70" />
                          Checkout
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          )}
        </div>

        {/* Footer - Stays anchored at bottom of modal */}
        <footer className="px-4 sm:px-6 pt-3 sm:pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 text-xs text-slate-500 font-medium">
          <div className="flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-slate-400" />
            <span>Secured by Paystack</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-widest opacity-70">Powered by</span>
            <span className="text-sm font-medium text-slate-900 tracking-tight">Recurra</span>
          </div>
        </footer>

      </div>
    </div>
  );
};

export default PlansHub;