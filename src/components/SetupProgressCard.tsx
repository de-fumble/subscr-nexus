import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CheckCircle2, Circle, ArrowRight, Key, CreditCard, Share2, ExternalLink, Webhook, Copy, Clock, Shield, Loader2, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface SetupProgressCardProps {
  hasPaymentProvider: boolean;
  hasPlans: boolean;
  orgId?: string;
  orgName?: string;
  isRecurraPending?: boolean;    // recurra_handling_request = true but recurra_keys_managed = false
  isRecurraManaged?: boolean;    // recurra_keys_managed = true (admin approved)
}

export function SetupProgressCard({ hasPaymentProvider, hasPlans, orgId, orgName, isRecurraPending, isRecurraManaged }: SetupProgressCardProps) {
  const navigate = useNavigate();
  const webhookUrl = "https://hhldoattlleyetxylfav.supabase.co/functions/v1/paystack-webhook";
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isPendingKeysModalOpen, setIsPendingKeysModalOpen] = useState(false);

  // Calculate progress percentage
  // Step 4 (sharing) is automatically considered complete if plans exist
  const step4Completed = hasPlans; // Sharing is available once plans exist
  const completedSteps = [hasPaymentProvider, hasPaymentProvider /* webhook implies keys */, hasPlans, step4Completed].filter(Boolean).length;
  const progressPercentage = (completedSteps / 4) * 100;

  // If no orgId, don't show (still loading)
  if (!orgId) {
    return null;
  }

  // Handle "Create Plan" click when Recurra is pending
  const handleCreatePlanClick = () => {
    if (isRecurraPending) {
      setIsPendingKeysModalOpen(true);
      return;
    }
    navigate("/plans");
  };

  const steps = [
    {
      id: 1,
      title: "Connect a payment provider",
      description: isRecurraManaged
        ? "Recurra is managing your payment processing. No configuration needed on your end."
        : isRecurraPending
          ? "Your request for Recurra to manage payments is being reviewed. Secure keys will be assigned shortly."
          : hasPaymentProvider
            ? "Your Paystack API keys are configured. Payments will be routed through your account."
            : "Connect your Paystack account by adding your API keys. If you don't have Paystack API keys, we'll help you collect payments through our system.",
      completed: hasPaymentProvider,
      isPending: isRecurraPending,
      action: isRecurraManaged ? "Managed by Recurra" : isRecurraPending ? "Pending approval" : hasPaymentProvider ? "Done" : "Configure payment",
      icon: isRecurraPending ? Clock : isRecurraManaged ? Shield : Key,
      onClick: () => {
        if (!isRecurraPending && !isRecurraManaged && !hasPaymentProvider) {
          setIsPaymentModalOpen(true);
        }
      },
    },
    {
      id: 2,
      title: "Configure your webhook URL (required)",
      description: isRecurraManaged
        ? "Webhooks are automatically configured when Recurra manages your payments."
        : hasPaymentProvider
          ? "Your webhook should be configured to receive payment alerts. Verify this in your Settings."
          : (
            <span>
              Copy this unique Webhook URL and paste it into your Paystack Dashboard to enable real-time payment syncing:
              <code className="mt-2 block break-all rounded-lg border border-slate-200/80 bg-slate-50 p-2.5 text-xs text-slate-700">{webhookUrl}</code>
            </span>
          ),
      completed: hasPaymentProvider || isRecurraManaged,
      isPending: isRecurraPending,
      action: isRecurraManaged ? "Auto-configured" : "Copy webhook URL",
      icon: Webhook,
      onClick: () => {
        if (!isRecurraManaged) {
          navigator.clipboard.writeText(webhookUrl);
          toast.success("Webhook URL copied to clipboard!");
        }
      },
    },
    {
      id: 3,
      title: "Create your first plan",
      description: hasPlans
        ? "You have successfully created subscription plans for your customers."
        : isRecurraPending
          ? "Plan creation will be available once the system finishes assigning your secure keys."
          : "Navigate to the Plans section in the sidebar and create your first subscription plan by entering the plan details including name, price, and billing interval.",
      completed: hasPlans,
      action: "Go to plans",
      icon: CreditCard,
      onClick: handleCreatePlanClick,
      disabled: !hasPaymentProvider || isRecurraPending, // Disable if keys aren't added OR pending
    },
    {
      id: 4,
      title: "Share your Plans Hub",
      description: hasPlans
        ? "Share your Plans Hub link or QR code with customers to enable them to view and subscribe to your plans. Access this from the Plans page."
        : "Once you've created your first plan, you can share your Plans Hub link or QR code with customers to collect and manage payments.",
      completed: hasPlans,
      action: "View Plans Hub",
      icon: Share2,
      onClick: () => navigate("/plans"),
      disabled: !hasPlans,
    },
  ];

  const panel = "rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
  const enter = (step: number) => ({
    className: "animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out fill-mode-both",
    style: { animationDelay: `${step * 70}ms` },
  });

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      {/* Progress summary */}
      <section
        style={enter(1).style}
        className={`relative overflow-hidden rounded-2xl bg-[#011b33] p-5 text-white shadow-lg shadow-slate-900/10 sm:p-7 ${enter(1).className}`}
      >
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-accent/25 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div>
            <p className="text-sm font-medium text-white/70">Setup progress</p>
            <p className="mt-2 text-[2.75rem] leading-none font-semibold tracking-tight tabular-nums sm:mt-3 sm:text-6xl">
              {Math.round(progressPercentage)}%
            </p>
          </div>
          <p className="pb-1 text-[13px] text-white/60 tabular-nums sm:pb-1.5 sm:text-sm">
            {completedSteps} of 4 steps complete
          </p>
        </div>
        <div className="relative mt-5 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-1000 ease-out"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </section>

      {/* Checklist */}
      <section style={enter(2).style} className={enter(2).className}>
        <h2 className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Setup checklist</h2>
        <ol className={`${panel} divide-y divide-slate-100 overflow-hidden`}>
          {steps.map((step) => {
            const Icon = step.icon;
            const isCompleted = step.completed;
            const isDisabled = step.disabled;
            const isPending = step.isPending && !isCompleted;

            return (
              <li
                key={step.id}
                className={cn(
                  "flex flex-col gap-3.5 px-4 py-4 transition-colors duration-200 sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-5",
                  isDisabled && !isCompleted && "opacity-60"
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                  <span
                    className={cn(
                      "flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                      isCompleted
                        ? "bg-accent/10 text-accent"
                        : isPending
                          ? "bg-amber-50 text-amber-600"
                          : "bg-slate-100 text-slate-600"
                    )}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : isPending ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Step {step.id}</p>
                    <h3 className="mt-0.5 text-sm font-semibold text-slate-900 sm:text-[15px]">{step.title}</h3>
                    <div className="mt-1 text-[13px] leading-relaxed text-slate-500 sm:text-sm">{step.description}</div>
                  </div>
                </div>

                <div className="shrink-0 pl-12 sm:pl-0">
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Done
                    </span>
                  ) : isPending ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
                      <Clock className="h-3.5 w-3.5" />
                      {step.action}
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      onClick={step.onClick}
                      disabled={isDisabled}
                      className="group h-11 sm:h-10 w-full rounded-xl bg-slate-900 px-4 text-[13px] sm:text-xs font-semibold text-white transition-all duration-200 hover:bg-slate-800 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-500 disabled:opacity-100 sm:w-auto"
                    >
                      {step.action}
                      {step.action.includes("Copy") ? (
                        <Copy className="ml-1.5 h-3.5 w-3.5" />
                      ) : (
                        <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                      )}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {hasPlans && orgId && (
        <section
          style={enter(3).style}
          className={`${panel} flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 ${enter(3).className}`}
        >
          <div className="min-w-0 max-w-full">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Your public hub</p>
            <code className="mt-1.5 block break-all rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-xs leading-relaxed text-slate-700">
              {window.location.origin}/plans-hub/{orgId}
            </code>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/plans")}
            className="h-11 sm:h-10 w-full sm:w-auto shrink-0 gap-2 rounded-xl border-slate-200 px-4 text-[13px] sm:text-xs font-semibold text-slate-900 transition-all duration-200 hover:bg-slate-50 active:scale-[0.98]"
          >
            <ExternalLink className="h-4 w-4" />
            View hub
          </Button>
        </section>
      )}

      {/* Payment Configuration Modal */}
      <Dialog open={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[700px] max-h-[88dvh] overflow-y-auto rounded-2xl border-accent/20 bg-background/95 backdrop-blur-xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Choose how to take payments</DialogTitle>
            <DialogDescription className="text-muted-foreground mt-2">
              How would you like to handle payments on your platform?
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-2">
            <Card 
              className="relative overflow-hidden cursor-pointer hover:border-accent/50 transition-all group border-2 border-accent/30 hover:border-accent shadow-md shadow-accent/5"
              onClick={async () => {
                setIsPaymentModalOpen(false);
                if (orgId) {
                  try {
                    const { error } = await supabase.from("organizations").update({ recurra_handling_request: true }).eq("id", orgId);
                    if (error) throw error;
                    toast.success("Request submitted! Recurra will assign secure keys shortly.");
                    setTimeout(() => window.location.reload(), 1000);
                  } catch (error: any) {
                    toast.error("Failed to set preference: " + error.message);
                  }
                } else {
                  toast.success("Recurra Payment Handling selected.");
                }
              }}
            >
              {/* Recommended badge */}
              <div className="absolute top-3 right-3 z-10">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-accent text-accent-foreground">
                  <Sparkles className="h-2.5 w-2.5" />
                  Recommended
                </span>
              </div>
              <div className="absolute inset-0 bg-accent/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardHeader className="pt-10 pb-3 border-b border-border/40 bg-accent/5">
                <CardTitle className="text-base text-foreground flex items-center gap-2">
                  <span className="flex h-8 w-8 rounded-full bg-accent/15 items-center justify-center text-accent">
                    <Shield className="h-4 w-4" />
                  </span>
                  Let Recurra handle it
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <p className="text-sm text-muted-foreground">
                  <strong className="text-foreground">2.5% charge</strong> on every payment made as Recurra's fee.
                </p>
                <ul className="text-sm text-muted-foreground space-y-1.5">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent shrink-0 mt-0.5" />
                    No setup needed, start collecting immediately
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent shrink-0 mt-0.5" />
                    Secure keys managed by our team
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent shrink-0 mt-0.5" />
                    Webhook auto-configured for you
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card 
              className="relative overflow-hidden cursor-pointer hover:border-accent/50 transition-all group border-2 border-transparent hover:border-accent"
              onClick={() => {
                setIsPaymentModalOpen(false);
                navigate("/dashboard/settings");
              }}
            >
              <div className="absolute inset-0 bg-accent/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-base text-foreground flex items-center gap-2">
                  <span className="flex h-8 w-8 rounded-full bg-muted items-center justify-center text-muted-foreground group-hover:text-accent transition-colors">
                    <Key className="h-4 w-4" />
                  </span>
                  Configure your own
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <p className="text-sm text-muted-foreground">
                  <strong className="text-foreground">0% charge</strong> from Recurra. No prior fee unless payment for the software license is required.
                </p>
                <ul className="text-sm text-muted-foreground space-y-1.5">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0 mt-0.5" />
                    Full control of your payment flow
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0 mt-0.5" />
                    Connect your own Paystack gateway
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0 mt-0.5" />
                    Manual webhook configuration
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </DialogContent>
      </Dialog>

      {/* Pending Keys Modal - shown when user tries to create plans while keys are pending */}
      <Dialog open={isPendingKeysModalOpen} onOpenChange={setIsPendingKeysModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[440px] rounded-2xl border-amber-500/20 bg-background/95 backdrop-blur-xl">
          <div className="flex flex-col items-center text-center py-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 mb-5">
              <Clock className="h-8 w-8 text-amber-500" />
            </div>
            <DialogTitle className="text-lg font-bold mb-2">Secure keys being assigned</DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm leading-relaxed max-w-xs">
              Plans cannot be created until the system is done assigning secure keys.
            </DialogDescription>
            <p className="text-xs text-muted-foreground/70 mt-3">
              This usually takes a short while. You'll be notified once your account is ready.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPendingKeysModalOpen(false)}
              className="mt-6 rounded-lg px-6"
            >
              Got it
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
