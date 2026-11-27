import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Check, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { CheckoutLayout, CheckoutNotFound, checkoutInputClass, checkoutLabelClass, CheckoutUnavailable } from "@/components/CheckoutLayout";

interface Payment {
  id: string;
  name: string;
  description: string | null;
  amount: number;
  currency: string;
  is_paid: boolean;
  is_active: boolean;
  org_id: string;
}

interface Organization {
  org_name: string;
  logo_url: string | null;
  email: string;
  accepting_payments?: boolean | null;
}

const Pay = () => {
  const { paymentId } = useParams();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    name: "",
  });

  useEffect(() => {
    fetchPayment();
  }, [paymentId]);

  const fetchPayment = async () => {
    try {
      const { data, error } = await supabase
        .from("one_time_payments")
        .select("*")
        .eq("id", paymentId)
        .single();

      if (error || !data || data.is_active === false) {
        toast.error("Payment link is invalid or inactive");
        return;
      }

      setPayment(data);

      // Fetch organization details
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
      toast.error("Failed to load payment");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const { data, error } = await supabase.functions.invoke("initialize-one-time-payment", {
        body: {
          email: formData.email,
          name: formData.name,
          payment_id: paymentId,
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
        toast.error(body?.error || error.message || "Failed to initialize payment");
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
      toast.error("Failed to start payment");
    } finally {
      setSubmitting(false);
    }
  };

  // Same component as the loaded page, so the card stays on screen and only its contents change
  if (loading) {
    return (
      <CheckoutLayout organization={null} loading summary={null} agreeVerb="paying">
        {null}
      </CheckoutLayout>
    );
  }

  if (!payment) {
    return (
      <CheckoutNotFound
        title="Payment not found"
        message="This payment link is invalid or no longer available."
      />
    );
  }

  // Removed is_paid check - payment pages are now reusable for multiple payers

  const amount = `${payment.currency && payment.currency !== "NGN" ? payment.currency : "₦"}${payment.amount.toLocaleString()}`;

  return (
    <CheckoutLayout
      organization={organization}
      backTo={`/plans-hub/${payment.org_id}`}
      agreeVerb="paying"
      summary={
        <>
          <Badge className="mb-3 px-3 py-1 bg-accent/10 hover:bg-accent/10 text-accent font-medium uppercase tracking-widest text-[10px] border-none shadow-none rounded-full">
            One-time payment
          </Badge>
          <h2 className="text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight leading-tight break-words">
            {payment.name}
          </h2>
          {payment.description && (
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">{payment.description}</p>
          )}

          <div className="mt-6 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-4xl lg:text-5xl font-medium tracking-tight text-slate-900 tabular-nums">
              {amount}
            </span>
            <span className="text-sm font-medium text-slate-400">one-time</span>
          </div>

          <ul className="mt-7 pt-7 border-t border-slate-100 lg:border-slate-200/70 space-y-3">
            {["Single payment", "No recurring charges", "Secure checkout"].map((feat) => (
              <li key={feat} className="flex items-start gap-3">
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
                Pay {amount}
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

export default Pay;