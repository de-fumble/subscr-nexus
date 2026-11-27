import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Clock3,
  FileText,
  Loader2,
  RotateCcw,
  SearchX,
  ShieldCheck,
  X,
} from "lucide-react";
import { TransactionReceiptDialog } from "./TransactionReceiptDialog";
import { cn } from "@/lib/utils";
import { card } from "@/lib/appleLayout";
import { CopyGlyph, useCopy, primaryActionClass, secondaryActionClass } from "@/components/payments/paymentKit";
import { formatDateTime } from "@/components/pageKit";

interface TransactionDetails {
  reference: string;
  amount: number;
  status: string;
  customer_email: string;
  customer_name: string;
  paid_at: string;
  plan: string;
  currency: string;
}

interface Organization {
  org_name: string;
  email: string;
  logo_url?: string | null;
}

interface VerifyTransactionCardProps {
  organization?: Organization | null;
}

type Lookup =
  | { state: "idle" }
  | { state: "loading"; reference: string }
  | { state: "found"; transaction: TransactionDetails }
  | { state: "missing"; reference: string }
  | { state: "error"; reference: string };

const RECENT_KEY = "recurra:verify-recent";
const RECENT_LIMIT = 4;

function readRecent(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string").slice(0, RECENT_LIMIT) : [];
  } catch {
    return [];
  }
}

function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // Storage unavailable (private mode): recent lookups just aren't remembered
  }
}

const STATUS = {
  success: {
    icon: CheckCircle2,
    title: "Payment successful",
    ring: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    glow: "from-emerald-500/[0.07]",
  },
  failed: {
    icon: AlertCircle,
    title: "Payment failed",
    ring: "bg-red-500/10 text-red-600 dark:text-red-400",
    glow: "from-red-500/[0.06]",
  },
  pending: {
    icon: Clock3,
    title: "Payment pending",
    ring: "bg-amber-500/[0.12] text-amber-600 dark:text-amber-400",
    glow: "from-amber-500/[0.07]",
  },
} as const;

const statusFor = (status: string) => (status === "success" ? STATUS.success : status === "failed" ? STATUS.failed : STATUS.pending);

const formatAmount = (amount: number, currency: string) => {
  const value = amount / 100;
  try {
    return new Intl.NumberFormat("en-NG", { style: "currency", currency: currency || "NGN", minimumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-US", { minimumFractionDigits: 2 })}`;
  }
};

/**
 * Look up a Paystack reference: one large field, then the payment as a receipt
 * with its status up top. Not-found and errors are answered in place rather than
 * only in a toast, so the page always shows what happened.
 */
export function VerifyTransactionCard({ organization }: VerifyTransactionCardProps) {
  const [reference, setReference] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ state: "idle" });
  const [showReceipt, setShowReceipt] = useState(false);
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [canPaste, setCanPaste] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCanPaste(typeof navigator !== "undefined" && !!navigator.clipboard?.readText);
  }, []);

  const remember = (ref: string) => {
    const next = [ref, ...recent.filter((r) => r !== ref)].slice(0, RECENT_LIMIT);
    setRecent(next);
    writeRecent(next);
  };

  const verify = async (value = reference) => {
    const ref = value.trim();
    if (!ref) {
      inputRef.current?.focus();
      return;
    }
    setReference(ref);
    setLookup({ state: "loading", reference: ref });

    try {
      const { data, error } = await supabase.functions.invoke("verify-transaction", {
        body: { reference: ref },
      });
      if (error) throw error;

      if (data?.transaction) {
        setLookup({ state: "found", transaction: data.transaction });
        remember(ref);
      } else {
        setLookup({ state: "missing", reference: ref });
      }
    } catch (error) {
      console.error("Error verifying transaction:", error);
      setLookup({ state: "error", reference: ref });
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    verify();
  };

  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) {
        setReference(text);
        verify(text);
      }
    } catch {
      inputRef.current?.focus();
    }
  };

  const reset = () => {
    setLookup({ state: "idle" });
    setReference("");
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const loading = lookup.state === "loading";

  return (
    <div className="space-y-4">
      {/* ── Lookup ─────────────────────────────────────────────── */}
      <section className={cn(card, "relative overflow-hidden px-5 pb-5 pt-7 sm:px-8 sm:pb-7 sm:pt-9")}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-accent/[0.06] to-transparent" />
        <div className="relative text-center">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[14px] bg-accent/10 text-accent">
            <ShieldCheck className="h-6 w-6" strokeWidth={1.8} />
          </span>
          <h2 className="text-[21px] font-semibold tracking-[-0.02em] text-black sm:text-[24px] dark:text-white">Verify a payment</h2>
          <p className="mx-auto mt-1.5 max-w-[380px] text-[13px] leading-relaxed text-black/45 dark:text-white/45">
            Enter a Paystack reference to confirm its status and issue a receipt.
          </p>
        </div>

        <form onSubmit={onSubmit} className="relative mx-auto mt-6 max-w-[520px]">
          <div className="flex items-center gap-1.5 rounded-[14px] bg-black/[0.04] p-1.5 ring-1 ring-inset ring-black/[0.06] transition-[background-color,box-shadow] duration-200 ease-apple focus-within:bg-white focus-within:ring-2 focus-within:ring-accent/45 dark:bg-white/[0.05] dark:ring-white/10 dark:focus-within:bg-white/[0.07]">
            <input
              ref={inputRef}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Transaction reference"
              aria-label="Transaction reference"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus
              className="h-10 min-w-0 flex-1 bg-transparent pl-2.5 font-mono text-base tracking-tight text-black outline-none placeholder:font-sans placeholder:tracking-normal placeholder:text-black/30 sm:text-[14px] dark:text-white dark:placeholder:text-white/30"
            />
            {reference && !loading && (
              <button
                type="button"
                onClick={() => setReference("")}
                aria-label="Clear"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/35 transition-colors hover:bg-black/[0.06] hover:text-black/60 dark:text-white/35"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.5} />
              </button>
            )}
            {!reference && canPaste && (
              <button
                type="button"
                onClick={paste}
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium text-black/55 transition-colors hover:bg-black/[0.05] hover:text-black dark:text-white/55 dark:hover:bg-white/[0.08]"
              >
                <ClipboardPaste className="h-4 w-4" /> <span className="hidden sm:inline">Paste</span>
              </button>
            )}
            <button
              type="submit"
              disabled={loading || !reference.trim()}
              aria-label="Verify"
              className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-black px-4 text-[13px] font-semibold text-white transition-[opacity,transform] duration-150 ease-apple hover:bg-black/85 active:scale-95 disabled:opacity-30 dark:bg-white dark:text-black"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" strokeWidth={2.5} />}
              <span className="hidden sm:inline">{loading ? "Checking" : "Verify"}</span>
            </button>
          </div>

          {recent.length > 0 && lookup.state === "idle" && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <span className="text-[11px] text-black/35 dark:text-white/35">Recent</span>
              {recent.map((ref) => (
                <button
                  key={ref}
                  type="button"
                  onClick={() => verify(ref)}
                  className="max-w-[180px] truncate rounded-full bg-black/[0.04] px-2.5 py-1 font-mono text-[11px] text-black/55 transition-colors hover:bg-black/[0.08] hover:text-black dark:bg-white/[0.06] dark:text-white/55 dark:hover:text-white"
                >
                  {ref}
                </button>
              ))}
            </div>
          )}
        </form>
      </section>

      {/* ── Result ─────────────────────────────────────────────── */}
      <div aria-live="polite">
        {lookup.state === "loading" && <ResultSkeleton />}

        {(lookup.state === "missing" || lookup.state === "error") && (
          <section key={lookup.reference} className={cn(card, "animate-rise-in flex flex-col items-center px-6 py-10 text-center")}>
            <span
              className={cn(
                "mb-3.5 flex h-11 w-11 items-center justify-center rounded-full",
                lookup.state === "missing" ? "bg-black/[0.05] text-black/45 dark:bg-white/[0.08] dark:text-white/50" : "bg-red-500/10 text-red-500",
              )}
            >
              {lookup.state === "missing" ? <SearchX className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
            </span>
            <p className="text-[15px] font-semibold text-black dark:text-white">
              {lookup.state === "missing" ? "No payment found" : "Couldn't check that reference"}
            </p>
            <p className="mt-1 max-w-[340px] text-[13px] leading-relaxed text-black/45 dark:text-white/45">
              {lookup.state === "missing" ? (
                <>
                  Nothing matches <span className="break-all font-mono text-black/70 dark:text-white/70">{lookup.reference}</span>. Check for typos or
                  extra characters.
                </>
              ) : (
                "Something went wrong reaching Paystack. Try again in a moment."
              )}
            </p>
            <div className="mt-5 flex gap-2">
              {lookup.state === "error" && (
                <button onClick={() => verify(lookup.reference)} className={cn(secondaryActionClass, "h-10")}>
                  <RotateCcw className="h-4 w-4" /> Try again
                </button>
              )}
              <button onClick={reset} className={cn(secondaryActionClass, "h-10")}>
                New lookup
              </button>
            </div>
          </section>
        )}

        {lookup.state === "found" && (
          <TransactionResult
            key={lookup.transaction.reference}
            transaction={lookup.transaction}
            onReceipt={() => setShowReceipt(true)}
            onReset={reset}
          />
        )}
      </div>

      {lookup.state === "idle" && <HowItWorks />}

      {lookup.state === "found" && (
        <TransactionReceiptDialog
          open={showReceipt}
          onOpenChange={setShowReceipt}
          transaction={lookup.transaction}
          organization={organization}
        />
      )}
    </div>
  );
}

function TransactionResult({
  transaction,
  onReceipt,
  onReset,
}: {
  transaction: TransactionDetails;
  onReceipt: () => void;
  onReset: () => void;
}) {
  const config = statusFor(transaction.status);
  const StatusIcon = config.icon;
  const { copied, copy } = useCopy();

  const rows = [
    { label: "Customer", value: transaction.customer_name || "—" },
    { label: "Email", value: transaction.customer_email || "—" },
    { label: "Plan", value: transaction.plan || "—" },
    { label: "Paid", value: transaction.paid_at ? formatDateTime(transaction.paid_at) : "—" },
  ];

  return (
    <section className={cn(card, "animate-rise-in overflow-hidden")}>
      <div className={cn("relative bg-gradient-to-b to-transparent px-5 pb-6 pt-8 text-center sm:px-8", config.glow)}>
        <span className={cn("verify-seal mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full", config.ring)}>
          <StatusIcon className="h-7 w-7" strokeWidth={1.9} />
        </span>
        <p className="text-[13px] font-medium text-black/50 dark:text-white/50">{config.title}</p>
        <p className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.035em] text-black tabular-nums sm:text-[40px] dark:text-white">
          {formatAmount(transaction.amount, transaction.currency)}
        </p>
      </div>

      {/* Perforation: the card reads as a receipt from here down */}
      <div aria-hidden="true" className="mx-5 border-t border-dashed border-black/[0.1] sm:mx-8 dark:border-white/[0.12]" />

      <dl className="px-5 py-2 sm:px-8">
        <div className="flex items-center justify-between gap-4 py-3">
          <dt className="shrink-0 text-[13px] text-black/45 dark:text-white/45">Reference</dt>
          <dd className="min-w-0">
            <button
              type="button"
              onClick={() => copy(transaction.reference)}
              className="group flex max-w-full items-center gap-1.5 rounded-[6px] px-1.5 py-0.5 font-mono text-[12px] text-black transition-colors hover:bg-black/[0.04] dark:text-white dark:hover:bg-white/[0.06]"
              title="Copy reference"
            >
              <span className="truncate">{transaction.reference}</span>
              <CopyGlyph copied={copied} className={cn("h-3 w-3", copied ? "text-accent" : "text-black/30 group-hover:text-black/60 dark:text-white/30")} />
            </button>
          </dd>
        </div>
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4 border-t border-black/[0.04] py-3 dark:border-white/[0.05]">
            <dt className="shrink-0 text-[13px] text-black/45 dark:text-white/45">{row.label}</dt>
            <dd className="min-w-0 truncate text-right text-[13px] font-medium text-black dark:text-white">{row.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col-reverse gap-2 border-t border-black/[0.05] p-4 sm:flex-row sm:justify-end sm:px-8 dark:border-white/[0.06]">
        <button onClick={onReset} className={cn(secondaryActionClass, "h-11 sm:h-10")}>
          New lookup
        </button>
        {transaction.status === "success" && (
          <button onClick={onReceipt} className={cn(primaryActionClass, "h-11 sm:h-10 sm:w-auto sm:px-5 sm:text-[14px]")}>
            <FileText className="h-4 w-4" strokeWidth={2} />
            Generate receipt
          </button>
        )}
      </div>
    </section>
  );
}

function ResultSkeleton() {
  return (
    <section className={cn(card, "animate-rise-in overflow-hidden")} aria-label="Checking">
      <div className="flex flex-col items-center px-5 pb-6 pt-8">
        <div className="skeleton mb-4 h-14 w-14 rounded-full" />
        <div className="skeleton h-3 w-28 rounded-full" />
        <div className="skeleton mt-3 h-8 w-44 rounded-lg" />
      </div>
      <div className="mx-5 border-t border-dashed border-black/[0.08] sm:mx-8" />
      <div className="space-y-4 px-5 py-5 sm:px-8">
        {[60, 44, 52, 38, 48].map((w) => (
          <div key={w} className="flex justify-between">
            <div className="skeleton h-3 w-16 rounded-full" />
            <div className="skeleton h-3 rounded-full" style={{ width: `${w}%` }} />
          </div>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { title: "Enter the reference", body: "From the Paystack email, dashboard or the customer's bank alert." },
    { title: "Confirm the status", body: "See the amount, customer and whether it went through." },
    { title: "Issue a receipt", body: "Download a branded PDF receipt for successful payments." },
  ];
  return (
    <ol className="grid gap-3 px-1 sm:grid-cols-3 sm:gap-5">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-3 sm:flex-col sm:gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[11px] font-semibold text-black/55 tabular-nums dark:bg-white/[0.08] dark:text-white/55">
            {i + 1}
          </span>
          <div>
            <p className="text-[13px] font-semibold text-black dark:text-white">{step.title}</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-black/45 dark:text-white/40">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
