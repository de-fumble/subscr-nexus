import { useEffect, useId, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { APPLE_FONT } from "@/lib/appleLayout";
import {
  primaryActionClass,
  secondaryActionClass,
  sheetDescriptionClass,
  sheetFieldClass,
  sheetLabelClass,
  sheetTitleClass,
} from "@/components/payments/paymentKit";

const destructiveActionClass =
  "flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-red-500 text-[15px] font-semibold text-white transition-[opacity,transform,background-color] duration-150 ease-apple hover:bg-red-600 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-30";

interface ReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  /** Context shown above the field, e.g. who or what is affected */
  summary?: ReactNode;
  label?: string;
  placeholder?: string;
  confirmLabel: string;
  /** Red confirm button for actions that take something away */
  destructive?: boolean;
  /** Allow confirming without writing anything */
  optional?: boolean;
  loading?: boolean;
  onConfirm: (reason: string) => void;
}

/**
 * The one dialog for decisions that need a written reason (reject, suspend,
 * decline). Opens as a sheet on phones; the reason is cleared each time it opens.
 */
export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  summary,
  label = "Reason",
  placeholder = "Explain the decision. The organisation will see this.",
  confirmLabel,
  destructive,
  optional,
  loading,
  onConfirm,
}: ReasonDialogProps) {
  const id = useId();
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  const canConfirm = optional || reason.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent sheetOnMobile className="sm:max-w-[440px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
        <DialogTitle className={sheetTitleClass}>{title}</DialogTitle>
        {description && <DialogDescription className={sheetDescriptionClass}>{description}</DialogDescription>}

        <form
          className="mt-5 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (canConfirm && !loading) onConfirm(reason.trim());
          }}
        >
          {summary && <div className="rounded-[14px] bg-black/[0.03] px-4 py-3 dark:bg-white/[0.05]">{summary}</div>}
          <div className="space-y-1.5">
            <label htmlFor={id} className={sheetLabelClass}>
              {label}
              {optional && <span className="text-black/30 dark:text-white/30"> (optional)</span>}
            </label>
            <textarea
              id={id}
              autoFocus
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={placeholder}
              disabled={loading}
              className={cn(sheetFieldClass, "h-auto min-h-[112px] resize-none py-3 leading-relaxed")}
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" onClick={() => onOpenChange(false)} disabled={loading} className={cn(secondaryActionClass, "h-12 sm:flex-1")}>
              Cancel
            </button>
            <button type="submit" disabled={!canConfirm || loading} className={cn(destructive ? destructiveActionClass : primaryActionClass, "sm:flex-1")}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {confirmLabel}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** A label/value list, the shape of every "details" block in the core panel */
export function DetailList({ rows, className }: { rows: { label: ReactNode; value: ReactNode; mono?: boolean }[]; className?: string }) {
  return (
    <dl className={cn("divide-y divide-black/[0.05] dark:divide-white/[0.06]", className)}>
      {rows.map((row, i) => (
        <div key={i} className="flex items-start justify-between gap-4 py-2.5">
          <dt className="shrink-0 text-[13px] text-black/45 dark:text-white/45">{row.label}</dt>
          <dd className={cn("min-w-0 break-words text-right text-[13px] font-medium text-black dark:text-white", row.mono && "font-mono text-[12px]")}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  loading?: boolean;
  /** For irreversible actions: the confirm button unlocks once this exact text is typed */
  confirmText?: string;
  onConfirm: () => void;
}

/** Confirmation for a single decisive action; irreversible ones ask you to type a name first */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, destructive, loading, confirmText, onConfirm }: ConfirmDialogProps) {
  const id = useId();
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (open) setTyped("");
  }, [open]);

  const unlocked = !confirmText || typed.trim().toLowerCase() === confirmText.trim().toLowerCase();

  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent sheetOnMobile className="sm:max-w-[420px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
        <DialogTitle className={sheetTitleClass}>{title}</DialogTitle>
        {description && <DialogDescription className={sheetDescriptionClass}>{description}</DialogDescription>}
        <form
          className="mt-5 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (unlocked && !loading) onConfirm();
          }}
        >
          {confirmText && (
            <div className="space-y-1.5">
              <label htmlFor={id} className={sheetLabelClass}>
                Type <span className="font-semibold text-black dark:text-white">{confirmText}</span> to confirm
              </label>
              <input id={id} autoFocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={loading} className={sheetFieldClass} />
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" onClick={() => onOpenChange(false)} disabled={loading} className={cn(secondaryActionClass, "h-12 sm:flex-1")}>
              Cancel
            </button>
            <button type="submit" autoFocus={!confirmText} disabled={!unlocked || loading} className={cn(destructive ? destructiveActionClass : primaryActionClass, "sm:flex-1")}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {confirmLabel}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
