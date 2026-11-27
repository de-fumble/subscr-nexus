import { useState } from "react";
import { Check, Download, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { primaryActionClass, secondaryActionClass, sheetDescriptionClass, sheetTitleClass } from "@/components/payments/paymentKit";
import { APPLE_FONT } from "@/lib/appleLayout";
import { cn } from "@/lib/utils";
import { downloadRevenueGuide } from "./downloadRevenueGuide";

const GUIDE_CONTENTS = ["Gross, refunds and net revenue", "Total revenue and revenue by plan", "Monthly trends, MRR, ARPU and churn", "Fees, limits and reconciling with Paystack"];

export function TourCompleteDialog({ open, onOpenChange, orgName }: { open: boolean; onOpenChange: (open: boolean) => void; orgName?: string | null }) {
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      await downloadRevenueGuide(orgName);
      toast.success("Guide downloaded");
      onOpenChange(false);
    } catch (error) {
      console.error("Revenue guide failed:", error);
      toast.error("Couldn't create the guide. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent sheetOnMobile className="overflow-hidden p-0 sm:max-w-[440px] sm:pb-0 dark:bg-[#1c1c1e] [&>button:last-child]:bg-white/15 [&>button:last-child]:text-white/80 [&>button:last-child:hover]:bg-white/25 [&>button:last-child:hover]:text-white" style={{ fontFamily: APPLE_FONT }}>
        {/* Brand band, echoing the overview card */}
        <div className="relative overflow-hidden bg-[hsl(180_60%_15%)] px-6 pb-6 pt-7 text-white">
          <svg viewBox="0 0 200 200" fill="none" aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 opacity-40">
            <path
              d="M150 100C150 127.614 127.614 150 100 150C72.3858 150 50 127.614 50 100C50 72.3858 72.3858 50 100 50C110 50 119.5 53 127.5 58"
              stroke="hsl(180 97% 62%)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path d="M145 105L150 100L155 105" stroke="hsl(180 97% 62%)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/15 ring-1 ring-inset ring-white/20">
            <Check className="h-5 w-5" strokeWidth={2.5} />
          </span>
          <DialogTitle className={cn(sheetTitleClass, "relative mt-4 text-white")}>You're all set</DialogTitle>
          <DialogDescription className={cn(sheetDescriptionClass, "relative text-white/70")}>
            That's the core of Recurra. Want to know exactly how each revenue figure is worked out?
          </DialogDescription>
        </div>

        <div className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 sm:pb-6">
          <div className="flex gap-3.5 rounded-[14px] bg-black/[0.03] p-4 dark:bg-white/[0.05]">
            <span className="flex h-12 w-10 shrink-0 flex-col items-center justify-center rounded-[6px] bg-white text-[hsl(180_60%_15%)] shadow-[0_1px_3px_rgba(0,0,0,0.12)] ring-1 ring-black/5 dark:bg-white/90">
              <FileText className="h-4 w-4" />
              <span className="mt-0.5 text-[8px] font-bold tracking-wide">PDF</span>
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-black dark:text-white">How Recurra calculates your revenue</p>
              <ul className="mt-1.5 space-y-1">
                {GUIDE_CONTENTS.map((item) => (
                  <li key={item} className="flex items-start gap-1.5 text-[12px] leading-snug text-black/55 dark:text-white/50">
                    <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-[hsl(180_97%_32%)]" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" onClick={() => onOpenChange(false)} disabled={busy} className={cn(secondaryActionClass, "h-12 sm:flex-1")}>
              Maybe later
            </button>
            <button type="button" onClick={download} disabled={busy} className={cn(primaryActionClass, "sm:flex-[1.4]")}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {busy ? "Preparing guide" : "Download guide"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
