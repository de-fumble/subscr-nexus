import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Building2, Lock, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";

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
}

/** 16px text on phones stops iOS zooming the page when a field is focused */
export const checkoutInputClass =
  "h-12 rounded-xl border-slate-200 bg-slate-50/50 text-base sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:border-slate-300 focus:bg-white focus:ring-0 focus-visible:ring-0 transition-colors";

export const checkoutLabelClass = "text-xs font-medium text-slate-500 uppercase tracking-widest";

/**
 * Shared shell for the public payment pages (subscribe and one-time pay).
 * Phones: full screen, summary stacked above the form.
 * sm and up: a centred card. lg and up: summary and form side by side.
 */
export function CheckoutLayout({ organization, backTo, summary, children, agreeVerb }: CheckoutLayoutProps) {
  const navigate = useNavigate();

  return (
    <div className="h-[100dvh] bg-white sm:bg-slate-50/80 flex items-center justify-center sm:p-6 md:p-8 font-sans relative overflow-hidden">
      {/* Subtle ambient backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden hidden sm:block">
        <div className="absolute top-0 left-1/4 w-[50%] h-[50%] rounded-full bg-accent/5 blur-[100px]" />
        <div className="absolute bottom-0 right-1/4 w-[40%] h-[40%] rounded-full bg-blue-400/5 blur-[80px]" />
      </div>

      <div className="w-full max-w-lg lg:max-w-4xl xl:max-w-5xl h-full sm:h-auto sm:max-h-[90dvh] bg-white sm:rounded-[2rem] sm:shadow-2xl sm:shadow-slate-200/60 sm:border sm:border-slate-200/80 overflow-hidden relative z-10 flex flex-col animate-in fade-in duration-500 ease-out">
        <header className="px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 border-b border-slate-100 bg-white/90 backdrop-blur-md z-20 flex justify-between items-center gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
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
          <div className="flex items-center gap-1.5 shrink-0 text-xs font-medium text-slate-500">
            <Lock className="h-3 w-3" />
            <span>Secure checkout</span>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain premium-scrollbar lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          {/* Summary */}
          <section className="px-4 pt-6 pb-8 sm:p-8 lg:p-10 xl:p-12 lg:bg-slate-50/60 lg:border-r lg:border-slate-100 animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out fill-mode-both">
            {backTo && (
              <button
                type="button"
                onClick={() => navigate(backTo)}
                className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors mb-6 lg:mb-8 -ml-1 px-1 py-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to plans
              </button>
            )}
            {summary}
          </section>

          {/* Form */}
          <section
            className="px-4 pt-8 pb-8 sm:p-8 lg:p-10 xl:p-12 border-t border-slate-100 lg:border-t-0 lg:flex lg:flex-col lg:justify-center animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out fill-mode-both"
            style={{ animationDelay: "90ms" }}
          >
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
          </section>
        </div>

        <footer className="px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 text-xs text-slate-500 font-medium">
          <div className="flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-slate-400" />
            <span>Secured by Paystack</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-widest opacity-70">Powered by</span>
            <span className="text-sm font-medium text-slate-900 tracking-tight">Recurra</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export function CheckoutNotFound({ title, message }: { title: string; message: string }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-[100dvh] bg-slate-50 flex items-center justify-center p-4 font-sans">
      <div className="text-center bg-white p-8 sm:p-10 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200 max-w-sm w-full animate-in fade-in zoom-in-95 duration-500">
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
