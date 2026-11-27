import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Download, Loader2, QrCode } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ResultMark } from "@/components/CheckoutLayout";
import { APPLE_FONT } from "@/lib/appleLayout";
import { formatNaira } from "@/components/charts/chartKit";
import { cn } from "@/lib/utils";
import { isPaymentsNotEnabledError } from "@/hooks/usePaymentAccess";
import {
  AmountField,
  AutoHeight,
  CopyLinkField,
  QrTile,
  downloadQrPng,
  paymentUrl,
  primaryActionClass,
  qrFileName,
  secondaryActionClass,
  sheetDescriptionClass,
  sheetFieldClass,
  sheetLabelClass,
  sheetTitleClass,
} from "./paymentKit";

const NAME_MAX = 100;
const DESCRIPTION_MAX = 500;

const paymentSchema = z.object({
  name: z.string().trim().min(1, "Give the link a name").max(NAME_MAX),
  amount: z.number().min(1, "Enter an amount of at least ₦1"),
  description: z.string().trim().max(DESCRIPTION_MAX).optional(),
});

type Step = "form" | "done" | "qr";

interface CreatedPayment {
  id: string;
  name: string;
  amount: number;
}

interface CreatePaymentDialogProps {
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once the link exists, so the list can show it */
  onCreated?: (paymentId: string) => void;
}

/** Creates a reusable payment link, then hands it over ready to share */
export function CreatePaymentDialog({ orgId, open, onOpenChange, onCreated }: CreatePaymentDialogProps) {
  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedPayment | null>(null);
  const [qrSvg, setQrSvg] = useState<SVGSVGElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  const nameMissing = !name.trim();
  const amountMissing = Number(amount || 0) < 1;

  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => {
      setStep("form");
      setName("");
      setAmount("");
      setDescription("");
      setTouched(false);
      setCreated(null);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [open]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);

    const parsed = paymentSchema.safeParse({
      name,
      amount: Number(amount || 0),
      description: description || undefined,
    });
    if (!parsed.success) return;

    setSubmitting(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        toast.error("Your session has ended. Please sign in again.");
        return;
      }

      const { data, error } = await supabase
        .from("one_time_payments")
        .insert({
          org_id: orgId,
          name: parsed.data.name,
          amount: parsed.data.amount,
          description: parsed.data.description,
          created_by: auth.user.id,
        })
        .select()
        .single();

      if (error) throw error;

      setCreated({ id: data.id, name: data.name, amount: data.amount });
      setStep("done");
      onCreated?.(data.id);
    } catch (error) {
      console.error("Error creating payment:", error);
      toast.error(
        isPaymentsNotEnabledError(error)
          ? "Payments aren't set up yet. Add your Paystack keys or request the platform key."
          : "Couldn't create the payment link. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = useCallback(async () => {
    if (!qrSvg || !created) return;
    setDownloading(true);
    try {
      await downloadQrPng(qrSvg, qrFileName(created.name));
    } catch (error) {
      console.error(error);
      toast.error("Couldn't save the QR code");
    } finally {
      setDownloading(false);
    }
  }, [qrSvg, created]);

  const heading = {
    form: { title: "New payment link", description: "A reusable link: share it anywhere and anyone can pay through it, as often as needed." },
    done: { title: "Your link is ready", description: "Share it with customers, or show them the QR code." },
    qr: { title: created?.name ?? "QR code", description: created ? `${formatNaira(created.amount)} per payment` : "" },
  }[step];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sheetOnMobile className="sm:max-w-[460px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
        <AutoHeight>
          <div className={step === "done" ? "sr-only" : undefined}>
            <DialogTitle className={cn(sheetTitleClass, step === "qr" && "truncate")}>{heading.title}</DialogTitle>
            <DialogDescription className={sheetDescriptionClass}>{heading.description}</DialogDescription>
          </div>

          {step === "form" && (
            <form key="form" onSubmit={handleSubmit} className="animate-soft-in mt-6 space-y-5" noValidate>
              <AmountField
                id="new-payment-amount"
                value={amount}
                onChange={setAmount}
                label="Amount per payment"
                invalid={touched && amountMissing}
                hint={touched && amountMissing ? "Enter an amount of at least ₦1" : "Each customer pays this amount"}
                disabled={submitting}
              />

              <div className="space-y-1.5">
                <label htmlFor="new-payment-name" className={sheetLabelClass}>
                  Name
                </label>
                <input
                  id="new-payment-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Evaluation fee"
                  maxLength={NAME_MAX}
                  autoComplete="off"
                  disabled={submitting}
                  aria-invalid={(touched && nameMissing) || undefined}
                  aria-describedby="new-payment-name-hint"
                  className={cn(sheetFieldClass, touched && nameMissing && "border-red-500/40 focus:border-red-500/50 focus:ring-red-500/15")}
                />
                <p id="new-payment-name-hint" className={cn("text-[12px]", touched && nameMissing ? "text-red-500" : "text-black/40 dark:text-white/40")}>
                  {touched && nameMissing ? "Give the link a name" : "Customers see this on the payment page"}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <label htmlFor="new-payment-description" className={sheetLabelClass}>
                    Description <span className="text-black/30 dark:text-white/30">(optional)</span>
                  </label>
                  <span
                    className={cn(
                      "text-[11px] tabular-nums transition-opacity duration-150",
                      description.length > DESCRIPTION_MAX * 0.8 ? "text-black/45 opacity-100 dark:text-white/45" : "opacity-0",
                    )}
                    aria-hidden="true"
                  >
                    {DESCRIPTION_MAX - description.length}
                  </span>
                </div>
                <textarea
                  id="new-payment-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What is this payment for?"
                  maxLength={DESCRIPTION_MAX}
                  rows={3}
                  disabled={submitting}
                  className={cn(sheetFieldClass, "h-auto min-h-[88px] resize-none py-3 leading-relaxed")}
                />
              </div>

              <button type="submit" className={primaryActionClass} disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Creating link
                  </>
                ) : (
                  "Create link"
                )}
              </button>
            </form>
          )}

          {step === "done" && created && (
            <div key="done" className="flex flex-col pt-3 text-center">
              <ResultMark status="success" />
              <div className="animate-rise-in">
                <p className="mt-5 text-[19px] font-semibold tracking-[-0.02em] text-black dark:text-white">Your link is ready</p>
                <p className="mx-auto mt-1 max-w-[300px] truncate text-[13px] text-black/50 dark:text-white/45">
                  {created.name} · {formatNaira(created.amount)}
                </p>

                <CopyLinkField url={paymentUrl(created.id)} className="mt-6 text-left" />

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={() => setStep("qr")} className={secondaryActionClass}>
                    <QrCode className="h-4 w-4" /> QR code
                  </button>
                  <button type="button" onClick={() => onOpenChange(false)} className={cn(primaryActionClass, "h-11 rounded-[12px] text-[14px]")}>
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === "qr" && created && (
            <div key="qr" className="animate-rise-in mt-6">
              <QrTile url={paymentUrl(created.id)} svgRef={setQrSvg} />
              <div className="mt-6 grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => setStep("done")} className={secondaryActionClass}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
                <button type="button" onClick={handleDownload} disabled={!qrSvg || downloading} className={secondaryActionClass}>
                  {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Save image
                </button>
              </div>
            </div>
          )}
        </AutoHeight>
      </DialogContent>
    </Dialog>
  );
}
