import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Building2, Lock, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CheckoutOrganization {
  org_name: string;
  logo_url: string | null;
}

interface CheckoutLayoutProps {
  organization: CheckoutOrganization | null;
  /** Where "Back to plans" goes; the link is hidden when omitted */
  backTo?: string;
  /** What is being paid for: name, price, what's included */
  summary: React.ReactNode;
  /** The payer's details form */
  children: React.ReactNode;
  /** "paying" / "subscribing", used in the terms line */
  agreeVerb: string;
  /**
   * While true, the card is drawn with placeholders. Render the same CheckoutLayout
   * for the loading and loaded states so the card stays put and only its contents
   * change.
   */
  loading?: boolean;
}

/** 16px text on phones stops iOS zooming the page when a field is focused */
export const checkoutInputClass =
  "h-12 rounded-xl border-slate-200 bg-slate-50/50 text-base sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:bg-white focus-visible:border-slate-300 focus-visible:ring-[3px] focus-visible:ring-slate-900/[0.06] transition-[border-color,box-shadow,background-color] duration-150";

export const checkoutLabelClass = "text-xs font-medium text-slate-500 uppercase tracking-widest";

const Bone = ({ className }: { className?: string }) => <div className={cn("skeleton", className)} />;

function SummaryPlaceholder() {
  return (
    <div aria-hidden="true">
      <Bone className="mb-4 h-6 w-28 rounded-full" />
      <Bone className="h-8 w-3/4 rounded-lg" />
      <Bone className="mt-3 h-3 w-2/3 rounded-full" />
      <Bone className="mt-8 h-11 w-1/2 rounded-xl" />
      <div className="mt-8 space-y-4 border-t border-slate-100 pt-7">
        {["w-2/3", "w-1/2", "w-3/5"].map((width) => (
          <div key={width} className="flex items-center gap-3">
            <Bone className="h-5 w-5 rounded-full" />
            <Bone className={cn("h-3 rounded-full", width)} />
          </div>
        ))}
      </div>
    </div>
  );
}

function FormPlaceholder() {
  return (
    <div aria-hidden="true">
      <Bone className="h-5 w-32 rounded-full" />
      <Bone className="mt-3 h-3 w-3/5 rounded-full" />
      <div className="mt-7 space-y-5">
        {[0, 1].map((i) => (
          <div key={i} className="space-y-2">
            <Bone className="h-2.5 w-20 rounded-full" />
            <Bone className="h-12 w-full rounded-xl" />
          </div>
        ))}
        <Bone className="!mt-7 h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}

/**
 * Shared shell for the public payment pages (subscribe and one-time pay).
 * Phones: full screen, summary stacked above the form.
 * sm and up: a centred card. lg and up: summary and form side by side.
 */
export function CheckoutLayout({ organization, backTo, summary, children, agreeVerb, loading = false }: CheckoutLayoutProps) {
  const navigate = useNavigate();

  return (
    <div className="h-[100dvh] bg-white sm:bg-slate-50/80 flex items-center justify-center sm:p-6 md:p-8 font-sans relative overflow-hidden">
      {/* Subtle ambient backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden hidden sm:block">
        <div className="absolute top-0 left-1/4 w-[50%] h-[50%] rounded-full bg-accent/5 blur-[100px]" />
        <div className="absolute bottom-0 right-1/4 w-[40%] h-[40%] rounded-full bg-blue-400/5 blur-[80px]" />
      </div>

      <div
        aria-busy={loading}
        className="w-full max-w-lg lg:max-w-4xl xl:max-w-5xl h-full sm:h-auto sm:max-h-[90dvh] bg-white sm:rounded-[2rem] sm:shadow-2xl sm:shadow-slate-200/60 sm:border sm:border-slate-200/80 overflow-hidden relative z-10 flex flex-col animate-in fade-in zoom-in-[0.985] duration-500 ease-apple"
      >
        <header className="px-4 sm:px-6 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5 sm:py-4 border-b border-slate-100 bg-white/90 backdrop-blur-md z-20 flex justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {loading ? (
              <>
                <Bone className="h-8 w-8 shrink-0 rounded-lg" />
                <Bone className="h-3.5 w-28 rounded-full" />
              </>
            ) : (
              <div key="org" className="flex items-center gap-3 min-w-0 animate-soft-in">
                {organization?.logo_url ? (
                  <img
                    src={organization.logo_url}
                    alt={organization.org_name}
                    className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-slate-100"
                  />
                ) : (
                  <div className="h-8 w-8 shrink-0 rounded-lg bg-slate-900 flex items-center justify-center">
                    <span className="text-sm font-medium text-white">
                      {organization?.org_name.charAt(0).toUpperCase() || "?"}
                    </span>
                  </div>
                )}
                <h1 className="text-sm font-medium text-slate-900 truncate">
                  {organization?.org_name || "Checkout"}
                </h1>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-xs font-medium text-slate-500">
            <Lock className="h-3 w-3" />
            <span>Secure checkout</span>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain premium-scrollbar lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          {/* Summary */}
          <section
            key={loading ? "summary-loading" : "summary"}
            className={cn(
              "px-4 pt-6 pb-8 sm:p-8 lg:p-10 xl:p-12 lg:bg-slate-50/60 lg:border-r lg:border-slate-100",
              !loading && "animate-rise-in",
            )}
          >
            {loading ? (
              <>
                <span className="sr-only" role="status">Loading checkout</span>
                <SummaryPlaceholder />
              </>
            ) : (
              <>
                {backTo && (
                  <button
                    type="button"
                    onClick={() => navigate(backTo)}
                    className="group flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors mb-6 lg:mb-8 -ml-1 px-1 py-1"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 ease-apple group-hover:-translate-x-0.5" />
                    Back to plans
                  </button>
                )}
                {summary}
              </>
            )}
          </section>

          {/* Form */}
          <section
            key={loading ? "form-loading" : "form"}
            className={cn(
              "px-4 pt-8 pb-8 sm:p-8 lg:p-10 xl:p-12 border-t border-slate-100 lg:border-t-0 lg:flex lg:flex-col lg:justify-center",
              !loading && "animate-rise-in",
            )}
            style={loading ? undefined : { animationDelay: "80ms" }}
          >
            {loading ? (
              <FormPlaceholder />
            ) : (
              <>
                {children}

                <p className="text-center text-[11px] text-slate-400 font-medium mt-4 leading-relaxed">
                  You will be redirected to Paystack to complete payment securely.
                </p>
                <p className="text-center text-[11px] text-slate-400 font-medium mt-4 leading-relaxed">
                  By {agreeVerb}, you agree to our{" "}
                  <Link to="/terms" className="text-slate-600 hover:text-slate-900 transition-colors">
                    Terms of Service
                  </Link>{" "}
                  and{" "}
                  <Link to="/privacy" className="text-slate-600 hover:text-slate-900 transition-colors">
                    Privacy Policy
                  </Link>
                </p>
              </>
            )}
          </section>
        </div>

        <CheckoutFooter className="pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4" />
      </div>
    </div>
  );
}

function CheckoutFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        "px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 text-xs text-slate-500 font-medium",
        className,
      )}
    >
      <div className="flex items-center gap-1.5">
        <Shield className="h-3.5 w-3.5 text-slate-400" />
        <span>Secured by Paystack</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] uppercase tracking-widest opacity-70">Powered by</span>
        <span className="text-sm font-medium text-slate-900 tracking-tight">Recurra</span>
      </div>
    </footer>
  );
}

/** Replaces the payer form when the organisation can't take payments right now */
export function CheckoutUnavailable({ orgName }: { orgName?: string | null }) {
  return (
    <div role="status" className="py-6 text-center">
      <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <Lock className="h-5 w-5" />
      </span>
      <h3 className="text-lg font-medium tracking-tight text-slate-900">Payments are paused</h3>
      <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-slate-500">
        {orgName || "This organisation"} isn't accepting payments right now. Please contact them or try again later. You haven't been charged.
      </p>
    </div>
  );
}

export function CheckoutNotFound({ title, message }: { title: string; message: string }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-[100dvh] bg-slate-50 flex items-center justify-center p-4 font-sans">
      <div className="text-center bg-white p-8 sm:p-10 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200 max-w-sm w-full animate-in fade-in zoom-in-[0.97] duration-500 ease-apple">
        <div className="mx-auto mb-6 h-14 w-14 rounded-2xl bg-slate-100 flex items-center justify-center">
          <Building2 className="h-7 w-7 text-slate-400" />
        </div>
        <h2 className="text-lg font-medium text-slate-900 mb-2">{title}</h2>
        <p className="text-sm text-slate-500 mb-8 leading-relaxed">{message}</p>
        <Button onClick={() => navigate("/")} className="w-full h-11 rounded-xl text-sm font-medium">
          Return home
        </Button>
      </div>
    </div>
  );
}

// ── Payment result ──────────────────────────────────────────────────────

export type CheckoutResultStatus = "verifying" | "success" | "failed";

/** The mark at the top of a result card: a spinning ring, then a check or cross that draws itself */
export function ResultMark({ status }: { status: CheckoutResultStatus }) {
  if (status === "verifying") {
    return (
      <div className="relative mx-auto h-16 w-16" aria-hidden="true">
        <svg viewBox="0 0 64 64" fill="none" className="absolute inset-0 h-full w-full animate-spin [animation-duration:1100ms]">
          <circle cx="32" cy="32" r="29" stroke="rgba(15,23,42,0.08)" strokeWidth="3" />
          <path d="M32 3a29 29 0 0 1 29 29" stroke="hsl(var(--accent))" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <Lock className="absolute inset-0 m-auto h-5 w-5 text-slate-400" />
      </div>
    );
  }

  const success = status === "success";
  return (
    <div className="relative mx-auto h-16 w-16" aria-hidden="true">
      <span className={cn("mark-halo absolute inset-0 rounded-full", success ? "bg-accent/30" : "bg-red-500/25")} />
      <svg viewBox="0 0 64 64" className="mark-pop relative h-full w-full">
        <circle cx="32" cy="32" r="32" fill={success ? "hsl(var(--accent))" : "hsl(4 74% 52%)"} />
        {success ? (
          <path
            d="M20 33.5 L28.5 42 L44.5 24.5"
            fill="none"
            stroke="#fff"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mark-draw"
            style={{ ["--mark-length" as string]: 38 }}
          />
        ) : (
          <>
            <path d="M24 24 L40 40" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" className="mark-draw" style={{ ["--mark-length" as string]: 24 }} />
            <path
              d="M40 24 L24 40"
              fill="none"
              stroke="#fff"
              strokeWidth="4.5"
              strokeLinecap="round"
              className="mark-draw"
              style={{ ["--mark-length" as string]: 24, animationDelay: "0.4s" }}
            />
          </>
        )}
      </svg>
    </div>
  );
}

interface CheckoutResultProps {
  status: CheckoutResultStatus;
  title: string;
  message?: string;
  /** Label / value rows shown in a receipt panel, e.g. the reference */
  details?: { label: string; value: React.ReactNode }[];
  note?: string;
  actions?: React.ReactNode;
}

/**
 * What a payer sees after Paystack sends them back: one card that moves from
 * "confirming" to the outcome in place, matching the checkout card they came from.
 */
export function CheckoutResult({ status, title, message, details, note, actions }: CheckoutResultProps) {
  return (
    <div className="min-h-[100dvh] bg-white sm:bg-slate-50/80 flex items-center justify-center sm:p-6 font-sans relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 overflow-hidden hidden sm:block">
        <div className="absolute top-0 left-1/4 w-[50%] h-[50%] rounded-full bg-accent/5 blur-[100px]" />
        <div className="absolute bottom-0 right-1/4 w-[40%] h-[40%] rounded-full bg-blue-400/5 blur-[80px]" />
      </div>

      {/* Phones: full screen with the footer on the bottom edge, like the checkout. sm and up: a centred card. */}
      <div className="relative z-10 flex min-h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-white sm:min-h-0 sm:rounded-[2rem] sm:border sm:border-slate-200/80 sm:shadow-2xl sm:shadow-slate-200/60 animate-in fade-in zoom-in-[0.985] duration-500 ease-apple">
        <div className="flex flex-1 flex-col justify-center px-6 pb-8 pt-[max(2.5rem,env(safe-area-inset-top))] text-center sm:px-10 sm:pt-12" role="status" aria-live="polite">
          <ResultMark key={status} status={status} />

          <div key={`copy-${status}`} className="animate-rise-in">
            <h1 className="mt-6 text-[22px] font-semibold tracking-[-0.02em] text-slate-900">{title}</h1>
            {message && <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">{message}</p>}

            {details && details.length > 0 && (
              <dl className="mt-7 space-y-2.5 rounded-2xl bg-slate-50 p-4 text-left">
                {details.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 text-sm">
                    <dt className="shrink-0 text-slate-500">{row.label}</dt>
                    <dd className="min-w-0 truncate text-right font-medium text-slate-900 tabular-nums">{row.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {note && <p className="mx-auto mt-5 max-w-xs text-xs leading-relaxed text-slate-400">{note}</p>}

            {actions && <div className="mt-7 flex flex-col gap-2.5">{actions}</div>}
          </div>
        </div>

        <CheckoutFooter className="pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4" />
      </div>
    </div>
  );
}
