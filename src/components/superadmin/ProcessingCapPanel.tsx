import { useEffect, useState } from "react";
import { Gauge, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/AdminDialogs";
import { Panel, StatusPill, formatDate, naira, rowSecondaryButton } from "@/components/pageKit";
import { AmountField, primaryActionClass, secondaryActionClass, sheetDescriptionClass, sheetTitleClass } from "@/components/payments/paymentKit";
import { APPLE_FONT } from "@/lib/appleLayout";
import { cn } from "@/lib/utils";

const STEPS = [500_000, 1_000_000, 5_000_000];
const stepLabel = (n: number) => `+₦${n >= 1_000_000 ? `${n / 1_000_000}M` : `${n / 1_000}k`}`;

interface ProcessingCapPanelProps {
  orgName: string;
  processed: number;
  cap: number | null;
  updatedAt?: string | null;
  canEdit: boolean;
  /** null removes the cap */
  onSave: (cap: number | null) => Promise<void>;
}

/** How much Recurra has processed for an organisation against the cap an admin set */
export function ProcessingCapPanel({ orgName, processed, cap, updatedAt, canEdit, onSave }: ProcessingCapPanelProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editOpen) setValue(cap != null ? String(cap) : "");
  }, [editOpen, cap]);

  const reached = cap != null && processed >= cap;
  const pct = cap ? Math.min(100, (processed / cap) * 100) : 0;
  const near = cap != null && !reached && pct >= 80;
  const next = Number(value || 0);
  const invalid = value !== "" && (!Number.isFinite(next) || next < 0);
  const wouldPause = value !== "" && !invalid && processed >= next;

  const save = async (nextCap: number | null) => {
    setSaving(true);
    try {
      await onSave(nextCap);
      setEditOpen(false);
      setRemoveOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Panel>
        <div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <span
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]",
              reached ? "bg-red-500/10 text-red-600 dark:text-red-400" : near ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-black/[0.04] text-black/45 dark:bg-white/[0.06] dark:text-white/45",
            )}
          >
            <Gauge className="h-[18px] w-[18px]" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[14px] font-semibold text-black dark:text-white">Processing cap</p>
              {cap == null ? (
                <StatusPill tone="neutral">No cap</StatusPill>
              ) : reached ? (
                <StatusPill tone="critical" pulse>
                  Payments paused
                </StatusPill>
              ) : near ? (
                <StatusPill tone="warning">Close to cap</StatusPill>
              ) : (
                <StatusPill tone="positive">Within cap</StatusPill>
              )}
            </div>
            <p className="mt-0.5 text-[13px] text-black/55 tabular-nums dark:text-white/50">
              {naira(processed)} processed
              {cap != null && (
                <>
                  {" "}
                  of {naira(cap)} · {reached ? "nothing" : naira(cap - processed)} left
                </>
              )}
            </p>
            {cap != null && (
              <div
                className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(pct)}
                aria-label="Share of cap used"
              >
                <div
                  className={cn("h-full rounded-full transition-[width] duration-500 ease-apple", reached ? "bg-red-500" : near ? "bg-amber-500" : "bg-accent")}
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}
            {updatedAt && cap != null && <p className="mt-1.5 text-[11px] text-black/40 dark:text-white/35">Set {formatDate(updatedAt)}</p>}
          </div>

          {canEdit && (
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => setEditOpen(true)} className={rowSecondaryButton}>
                {cap == null ? "Set cap" : reached ? "Raise cap" : "Change"}
              </button>
              {cap != null && (
                <button type="button" onClick={() => setRemoveOpen(true)} className={cn(rowSecondaryButton, "text-red-600 dark:text-red-400")}>
                  Remove
                </button>
              )}
            </div>
          )}
        </div>
      </Panel>

      <Dialog open={editOpen} onOpenChange={(open) => !saving && setEditOpen(open)}>
        <DialogContent sheetOnMobile className="sm:max-w-[440px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
          <DialogTitle className={sheetTitleClass}>{cap == null ? "Set a processing cap" : "Change the processing cap"}</DialogTitle>
          <DialogDescription className={sheetDescriptionClass}>
            The most Recurra will process for {orgName}. When payments reach it, their links, checkouts and card retries pause until you raise or remove the cap.
          </DialogDescription>
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (value !== "" && !invalid) void save(next);
            }}
          >
            <AmountField
              id="processing-cap"
              label="Cap"
              value={value}
              onChange={setValue}
              invalid={invalid}
              hint={`${naira(processed)} processed so far`}
              disabled={saving}
              autoFocus
            />
            <div className="flex flex-wrap justify-center gap-2">
              {STEPS.map((step) => (
                <button
                  key={step}
                  type="button"
                  disabled={saving}
                  onClick={() => setValue(String(Math.max(cap ?? 0, processed, next) + step))}
                  className="rounded-full bg-black/[0.05] px-3 py-1 text-[12px] font-medium text-black/70 tabular-nums transition-colors hover:bg-black/[0.08] dark:bg-white/[0.08] dark:text-white/75 dark:hover:bg-white/[0.12]"
                >
                  {stepLabel(step)}
                </button>
              ))}
            </div>
            {wouldPause && (
              <p className="rounded-[12px] bg-amber-500/[0.08] px-3.5 py-2.5 text-[12px] text-amber-800 dark:text-amber-300">
                This is at or below what they've already processed, so payments pause as soon as you save.
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
              <button type="button" onClick={() => setEditOpen(false)} disabled={saving} className={cn(secondaryActionClass, "h-12 sm:flex-1")}>
                Cancel
              </button>
              <button type="submit" disabled={saving || value === "" || invalid} className={cn(primaryActionClass, "sm:flex-1")}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save cap
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title={`Remove ${orgName}'s cap?`}
        description={reached ? "Payments resume straight away and there'll be no limit on what Recurra processes for them." : "There'll be no limit on what Recurra processes for them."}
        confirmLabel="Remove cap"
        destructive
        loading={saving}
        onConfirm={() => void save(null)}
      />
    </>
  );
}
