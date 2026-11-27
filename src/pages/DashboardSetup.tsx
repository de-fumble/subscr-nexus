import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { SetupProgressCard } from "@/components/SetupProgressCard";
import { useOrgRole } from "@/hooks/useOrgRole";
import { PremiumLoader } from "@/components/PremiumLoader";
import { ArrowRight } from "lucide-react";
import { FloatingSupport } from "@/components/FloatingSupport";
import logoImage from "@/assets/logo.svg";

interface Organization {
  id: string;
  org_name: string;
  email: string;
  paystack_connected?: boolean | null;
  paystack_public_key?: string | null;
  recurra_handling_request?: boolean | null;
  recurra_keys_managed?: boolean | null;
  uses_platform_key?: boolean | null;
}

const DashboardSetup = () => {
  const navigate = useNavigate();
  const { role, canAccessSettings } = useOrgRole();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [userEmail, setUserEmail] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [hasPlans, setHasPlans] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { navigate("/auth"); return; }
      setUserEmail(user.email);

      let orgData = null;
      const { data: ownedOrg } = await supabase
        .from("organizations")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (ownedOrg) {
        orgData = ownedOrg;
      } else {
        const { data: membership } = await supabase
          .from("organization_members")
          .select("org_id")
          .eq("user_id", user.id)
          .maybeSingle();
        if (membership) {
          const { data: staffOrg } = await supabase
            .from("organizations")
            .select("*")
            .eq("id", membership.org_id)
            .maybeSingle();
          orgData = staffOrg;
        }
      }

      if (!orgData) { navigate("/auth"); return; }
      setOrganization(orgData);

      const { count } = await supabase
        .from("subscription_plans")
        .select("*", { count: "exact", head: true })
        .eq("org_id", orgData.id)
        .eq("is_active", true);
      setHasPlans((count || 0) > 0);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <PremiumLoader message="Loading setup" />;

  const setupComplete = (!!organization?.paystack_connected || !!organization?.uses_platform_key) && hasPlans;

  return (
    <SidebarInset className="flex-1 flex flex-col min-w-0">
      <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur-xl sm:px-6">
        <SidebarTrigger className="shrink-0 text-slate-500 transition-colors hover:text-slate-900" />
        <h1 className="text-[15px] font-semibold tracking-tight text-slate-900">Setup</h1>
      </header>

      <main className="flex-1 min-w-0 overflow-x-hidden overflow-y-auto bg-slate-50">
        <div className="mx-auto w-full max-w-3xl px-4 pb-20 pt-5 sm:px-6 sm:pt-10 md:pb-16">
          <div className="mb-5 flex items-center gap-3 sm:gap-4 animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out fill-mode-both sm:mb-8">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:h-14 sm:w-14">
              <img src={logoImage} alt="Recurra Logo" className="h-8 w-8 rounded-[28%] object-cover sm:h-9 sm:w-9" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold leading-snug tracking-tight text-slate-900 break-words sm:text-2xl">
                Welcome to {organization?.org_name || "Recurra"}
              </h2>
              <p className="mt-0.5 text-[13px] leading-snug text-slate-500 sm:mt-1 sm:text-sm">
                Complete these few steps to start collecting payments.
              </p>
            </div>
          </div>

          <SetupProgressCard
            hasPaymentProvider={!!organization?.paystack_connected || !!organization?.uses_platform_key}
            hasPlans={hasPlans}
            orgId={organization?.id}
            orgName={organization?.org_name}
            isRecurraPending={!!organization?.recurra_handling_request && !organization?.paystack_connected && !organization?.uses_platform_key}
            isRecurraManaged={!!organization?.uses_platform_key}
          />

          <div
            className="mt-6 flex justify-end animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out fill-mode-both sm:mt-8"
            style={{ animationDelay: "280ms" }}
          >
            <button
              onClick={() => {
                sessionStorage.setItem("setup_redirect_done", "true");
                navigate("/dashboard", { replace: true });
              }}
              className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-6 text-sm font-semibold text-accent-foreground transition-all duration-200 hover:bg-accent/90 active:scale-[0.98] sm:w-auto"
            >
              {setupComplete ? "Go to dashboard" : "Continue to dashboard"}
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
        <FloatingSupport />
      </main>
    </SidebarInset>
  );
};

export default DashboardSetup;
