import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, KeyRound, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { APPLE_FONT } from "@/lib/appleLayout";
import { cn } from "@/lib/utils";
import type { PaymentAccess } from "@/hooks/usePaymentAccess";
import { primaryActionClass, secondaryActionClass, sheetDescriptionClass, sheetTitleClass } from "./paymentKit";

const copy = (requested: boolean, access?: PaymentAccess) =>
  access?.capReached
    ? {
        title: "Payments are paused",
        body: `You've reached your processing limit${access.cap != null ? ` of ₦${access.cap.toLocaleString("en-NG")}` : ""}. Customers can't pay and new plans or links can't be created until Recurra raises it. Contact Recurra support.`,
      }
    : requested
    ? {
        title: "Waiting for Recurra",
        body: "You've asked for the Recurra platform key. Once the team assigns it you can create plans and take payments. You can also add your own Paystack keys now.",
      }
    : {
        title: "Payments aren't set up",
        body: "Add your Paystack API keys, or ask Recurra for the platform key. Until then you can't create plans or payment links, and customers can't pay you.",
      };

function Actions({ access, onDone, stacked }: { access: PaymentAccess; onDone?: () => void; stacked?: boolean }) {
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  if (access.capReached) {
    return onDone ? (
      <button type="button" onClick={onDone} className={primaryActionClass}>
        Got it
      </button>
    ) : null;
  }

  const request = async () => {
    setSending(true);
    try {
      await access.request();
      toast.success("Request sent. Recurra will assign the platform key.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't send the request");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={cn("flex gap-2", stacked ? "flex-col" : "flex-col sm:flex-row")}>
      <button
        type="button"
        onClick={() => {
          onDone?.();
          navigate("/dashboard/settings");
        }}
        className={cn(primaryActionClass, !stacked && "sm:h-10 sm:w-auto sm:rounded-[12px] sm:px-4 sm:text-[14px]")}
      >
        <KeyRound className="h-4 w-4" />
        Add Paystack keys
      </button>
      {!access.requested && (
        <button type="button" onClick={request} disabled={sending} className={cn(secondaryActionClass, stacked && "h-12 rounded-[14px]")}>
          {sending && <Loader2 className="h-4 w-4 animate-spin" />}
          Request platform key
        </button>
      )}
    </div>
  );
}

/** Inline banner for pages where plans or payment links would be created */
export function PaymentsLockedNotice({ access, className }: { access: PaymentAccess; className?: string }) {
  if (access.loading || access.accepting) return null;
  const { title, body } = copy(access.requested, access);
  const Icon = access.requested && !access.capReached ? Clock : Lock;
  return (
    <section
      role="status"
      className={cn(
        "animate-rise-in flex flex-col gap-4 rounded-[18px] border border-amber-500/20 bg-amber-500/[0.06] p-4 sm:flex-row sm:items-center sm:p-5 dark:border-amber-400/20 dark:bg-amber-400/[0.07]",
        className,
      )}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-amber-500/15 text-amber-700 dark:text-amber-300">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-black dark:text-white">{title}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-black/60 dark:text-white/55">{body}</p>
      </div>
      <Actions access={access} />
    </section>
  );
}

/** Shown in place of a create form when the organisation can't take payments */
export function PaymentsLockedDialog({ open, onOpenChange, access }: { open: boolean; onOpenChange: (open: boolean) => void; access: PaymentAccess }) {
  const { title, body } = copy(access.requested, access);
  const Icon = access.requested && !access.capReached ? Clock : Lock;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sheetOnMobile className="sm:max-w-[420px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
        <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-amber-500/15 text-amber-700 dark:text-amber-300">
          <Icon className="h-5 w-5" />
        </span>
        <DialogTitle className={cn(sheetTitleClass, "mt-4")}>{title}</DialogTitle>
        <DialogDescription className={sheetDescriptionClass}>{body}</DialogDescription>
        <div className="mt-6">
          <Actions access={access} onDone={() => onOpenChange(false)} stacked />
        </div>
      </DialogContent>
    </Dialog>
  );
}
