import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, Check, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { CheckoutLayout, CheckoutNotFound, checkoutInputClass, checkoutLabelClass, CheckoutUnavailable } from "@/components/CheckoutLayout";

interface Plan {
  id: string;
  name: string;
  description: string | null;
  price: number;
  interval: string;
  category: string | null;
  paystack_plan_code: string;
  org_id: string;
  currency: string;
  features?: string[] | null;
}

interface Organization {
  org_name: string;
  logo_url: string | null;
  email: string;
  accepting_payments?: boolean | null;
}

const INTERVAL_MAP: Record<string, string> = {
  daily: "day",
  weekly: "week",
  monthly: "month",
  quarterly: "quarter",
  biannually: "6 months",
  annually: "year",
};

const BILLED_LABEL: Record<string, string> = {
  daily: "Billed daily",
  weekly: "Billed weekly",
  monthly: "Billed monthly",
  quarterly: "Billed quarterly",
  biannually: "Billed every 6 months",
  annually: "Billed annually",
};

const Subscribe = () => {
  const { planId } = useParams();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    name: "",
  });

  useEffect(() => {
    fetchPlan();
  }, [planId]);

  const fetchPlan = async () => {
    try {
      const { data, error } = await supabase
        .from("subscription_plans")
        .select("id, name, description, price, interval, category, paystack_plan_code, org_id, currency, features")
        .eq("id", planId)
        .eq("is_active", true)
        .single();

      if (error || !data) {
        toast.error("Plan not found or inactive");
        return;
      }

      setPlan(data);

      const { data: orgData } = await supabase
        .from("organization_profiles")
        .select("org_name, logo_url, email, accepting_payments")
        .eq("id", data.org_id)
        .single();

      if (orgData) {
        setOrganization(orgData);
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to load plan");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const { data, error } = await supabase.functions.invoke("initialize-subscription", {
        body: {
          email: formData.email,
          name: formData.name,
          plan_code: plan?.paystack_plan_code,
          plan_id: planId,
        },
      });

      if (error) {
        console.error("Error:", error);
        let body: { error?: string; code?: string } | undefined;
        if ("context" in error && error.context instanceof Response) {
          try {
            body = await error.context.json();
          } catch {
            /* body wasn't JSON */
          }
        }
        if (body?.code === "payments_not_enabled" || body?.code === "processing_cap_reached") {
          setOrganization((org) => (org ? { ...org, accepting_payments: false } : org));
          return;
        }
        toast.error(body?.error || error.message || "Failed to initialize subscription");
        return;
      }

      if (data.error) {
        toast.error(data.error);
        return;
      }

      if (data.authorization_url) {
        window.location.href = data.authorization_url;
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to start subscription");
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (val: number, currency: string) =>
    `${currency === "NGN" ? "₦" : currency}${val.toLocaleString()}`;

  // Same component as the loaded page, so the card stays on screen and only its contents change
  if (loading) {
    return (
      <CheckoutLayout organization={null} loading summary={null} agreeVerb="subscribing">
        {null}
      </CheckoutLayout>
    );
  }

  if (!plan) {
    return (
      <CheckoutNotFound
        title="Plan not found"
        message="This subscription plan is no longer available or has been deactivated."
      />
    );
  }

  const intervalText = INTERVAL_MAP[plan.interval] || plan.interval;

  return (
    <CheckoutLayout
      organization={organization}
      backTo={`/plans-hub/${plan.org_id}`}
      agreeVerb="subscribing"
      summary={
        <>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Badge className="px-3 py-1 bg-accent/10 hover:bg-accent/10 text-accent font-medium uppercase tracking-widest text-[10px] border-none shadow-none rounded-full">
              Subscription
            </Badge>
            {plan.category && (
              <span className="text-[10px] font-medium uppercase tracking-widest px-2 py-1 rounded-full bg-slate-100 text-slate-500">
                {plan.category}
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight leading-tight break-words">
            {plan.name}
          </h2>
          {plan.description && (
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">{plan.description}</p>
          )}

          <div className="mt-6 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-4xl lg:text-5xl font-medium tracking-tight text-slate-900 tabular-nums">
              {formatCurrency(plan.price, plan.currency || "NGN")}
            </span>
            <span className="text-sm font-medium text-slate-400">/{intervalText}</span>
          </div>

          <ul className="mt-7 pt-7 border-t border-slate-100 lg:border-slate-200/70 space-y-3">
            {plan.features?.map((feat, i) => (
              <li key={`custom-${i}`} className="flex items-start gap-3">
                <span className="flex-none flex items-center justify-center h-5 w-5 rounded-full bg-accent/10 text-accent">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium text-slate-900">{feat}</span>
              </li>
            ))}
            {[
              BILLED_LABEL[plan.interval] || `Billed every ${intervalText}`,
              "Cancel anytime",
              "Instant activation",
            ].map((feat, i) => (
              <li key={`static-${i}`} className="flex items-start gap-3">
                <span className="flex-none flex items-center justify-center h-5 w-5 rounded-full bg-slate-200/50 text-slate-400">
                  <Check className="h-3 w-3 stroke-[3]" />
                </span>
                <span className="text-sm font-medium text-slate-700">{feat}</span>
              </li>
            ))}
          </ul>
        </>
      }
    >
      {organization?.accepting_payments === false ? (
        <CheckoutUnavailable orgName={organization.org_name} />
      ) : (
        <>
        <h3 className="text-lg font-medium text-slate-900 tracking-tight">Your details</h3>
        <p className="mt-1 mb-6 text-sm text-slate-500">Enter your details to continue to payment.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name" className={checkoutLabelClass}>
              Full name
            </Label>
            <Input
              id="name"
              autoComplete="name"
              placeholder="Enter your full name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              disabled={submitting}
              className={checkoutInputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email" className={checkoutLabelClass}>
              Email address
            </Label>
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="Enter your email address"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
              disabled={submitting}
              className={checkoutInputClass}
            />
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="group w-full h-12 rounded-xl text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 transition-all duration-200 active:scale-[0.98] !mt-6"
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Opening secure checkout
              </>
            ) : (
              <>
                Subscribe for {formatCurrency(plan.price, plan.currency || "NGN")}/{intervalText}
                <ChevronRight className="h-4 w-4 ml-1 opacity-70 transition-transform duration-200 group-hover:translate-x-0.5" />
              </>
            )}
          </Button>
        </form>
        </>
      )}
    </CheckoutLayout>
  );
};

export default Subscribe;
