import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isPaymentsNotEnabledError } from "@/hooks/usePaymentAccess";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ResultMark } from "@/components/CheckoutLayout";
import { APPLE_FONT } from "@/lib/appleLayout";
import { formatNaira } from "@/components/charts/chartKit";
import {
  AmountField,
  AutoHeight,
  CopyLinkField,
  QrTile,
  paymentUrl,
  primaryActionClass,
  sheetDescriptionClass,
  sheetFieldClass,
  sheetLabelClass,
  sheetTitleClass,
} from "./paymentKit";

const MIN_AMOUNT = 100;
const DEFAULT_DESCRIPTION = "RECURRA CHECKOUT";
/** How long the confirmation stays up before the dialog closes itself */
const AUTO_CLOSE_MS = 3000;

type Step = "form" | "qr" | "success";

interface QuickCheckoutDialogProps {
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Charge someone on the spot: enter an amount, they scan the code with their
 * phone and pay, and the dialog confirms the moment the payment lands.
 */
export function QuickCheckoutDialog({ orgId, open, onOpenChange }: QuickCheckoutDialogProps) {
  const [step, setStep] = useState<Step>("form");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const amountValue = Number(amount || 0);
  const tooSmall = amountValue > 0 && amountValue < MIN_AMOUNT;
  const canSubmit = amountValue >= MIN_AMOUNT && !submitting;

  // Listen for the payment: realtime first, polling as a fallback
  useEffect(() => {
    if (step !== "qr" || !paymentId) return;
    let settled = false;

    const succeed = () => {
      if (settled) return;
      settled = true;
      setStep("success");
    };

    const channel = supabase
      .channel(`transactions-${paymentId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "one_time_payment_transactions", filter: `payment_id=eq.${paymentId}` },
        succeed,
      )
      .subscribe();

    const check = async () => {
      const { data } = await supabase
        .from("one_time_payment_transactions")
        .select("id")
        .eq("payment_id", paymentId)
        .limit(1)
        .maybeSingle();
      if (data) succeed();
    };

    const interval = window.setInterval(check, 3000);
    check();

    return () => {
      settled = true;
      window.clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [step, paymentId]);

  // Close a moment after confirming, once the person has seen it
  useEffect(() => {
    if (step !== "success") return;
    const timer = window.setTimeout(() => onOpenChange(false), AUTO_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [step, onOpenChange]);

  // Start fresh next time, after the close animation has finished
  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => {
      setStep("form");
      setAmount("");
      setDescription("");
      setTouched(false);
      setPaymentId(null);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [open]);

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("No user");

      const { data, error } = await supabase
        .from("one_time_payments")
        .insert({
          org_id: orgId,
          name: "Quick Checkout",
          description: description.trim() || DEFAULT_DESCRIPTION,
          amount: amountValue,
          currency: "NGN",
          is_quick_payment: true,
          created_by: auth.user.id,
        })
        .select()
        .single();

      if (error) throw error;
      setPaymentId(data.id);
      setStep("qr");
    } catch (error) {
      console.error(error);
      toast.error(
        isPaymentsNotEnabledError(error)
          ? "Payments aren't set up yet. Add your Paystack keys or request the platform key."
          : "Couldn't create the checkout. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const heading = {
    form: { title: "Quick Checkout", description: "Charge a customer on the spot. They scan the code and pay on their phone." },
    qr: { title: "Scan to pay", description: "Ask your customer to point their phone camera at the code." },
    success: { title: "Payment received", description: "The payment has been confirmed." },
  }[step];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sheetOnMobile className="sm:max-w-[420px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
        <AutoHeight>
          {/* Read by assistive tech on every step; the success step shows its own large heading */}
          <div className={step === "success" ? "sr-only" : undefined}>
            <DialogTitle className={sheetTitleClass}>{heading.title}</DialogTitle>
            <DialogDescription className={sheetDescriptionClass}>{heading.description}</DialogDescription>
          </div>

          {step === "form" && (
            <form key="form" onSubmit={handleGenerate} className="animate-soft-in mt-6 space-y-5" noValidate>
              <AmountField
                id="quick-checkout-amount"
                value={amount}
                onChange={setAmount}
                autoFocus
                invalid={touched && (tooSmall || amountValue === 0)}
                hint={`Minimum ₦${MIN_AMOUNT}`}
              />

              <div className="space-y-1.5">
                <label htmlFor="quick-checkout-description" className={sheetLabelClass}>
                  Description <span className="text-black/30 dark:text-white/30">(optional)</span>
                </label>
                <input
                  id="quick-checkout-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={DEFAULT_DESCRIPTION}
                  maxLength={120}
                  className={sheetFieldClass}
                />
              </div>

              <button type="submit" className={primaryActionClass} disabled={submitting || (touched && !canSubmit)}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Creating code
                  </>
                ) : (
                  "Generate QR code"
                )}
              </button>
            </form>
          )}

          {step === "qr" && paymentId && (
            <div key="qr" className="animate-rise-in mt-6">
              <div className="mb-5 text-center">
                <p className="text-[34px] font-semibold leading-none tracking-[-0.03em] text-black tabular-nums dark:text-white">
                  {formatNaira(amountValue)}
                </p>
                <p className="mt-2 truncate text-[12px] font-medium uppercase tracking-[0.06em] text-black/35 dark:text-white/35">
                  {description.trim() || DEFAULT_DESCRIPTION}
                </p>
              </div>

              <QrTile url={paymentUrl(paymentId)} waiting />

              <p className="mt-6 flex items-center justify-center gap-2 text-[13px] font-medium text-black/55 dark:text-white/50" role="status">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent/60 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                </span>
                Waiting for payment
              </p>

              <div className="mt-5 border-t border-black/[0.06] pt-5 dark:border-white/10">
                <p className="mb-2 text-center text-[12px] text-black/40 dark:text-white/40">Or send them the link</p>
                <CopyLinkField url={paymentUrl(paymentId)} />
              </div>
            </div>
          )}

          {step === "success" && (
            <div key="success" className="flex flex-col items-center pb-1 pt-4 text-center">
              <ResultMark status="success" />
              <div className="animate-rise-in">
                <p className="mt-5 text-[13px] font-medium text-black/45 dark:text-white/45">Payment received</p>
                <p className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.03em] text-black tabular-nums dark:text-white">
                  {formatNaira(amountValue)}
                </p>
              </div>
              <div className="mt-7 h-1 w-24 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10" aria-hidden="true">
                <div className="drain-bar h-full w-full rounded-full bg-accent/70" style={{ ["--drain-duration" as string]: `${AUTO_CLOSE_MS}ms` }} />
              </div>
              <p className="mt-2 text-[11px] text-black/35 dark:text-white/35">Closing automatically</p>
            </div>
          )}
        </AutoHeight>
      </DialogContent>
    </Dialog>
  );
}
