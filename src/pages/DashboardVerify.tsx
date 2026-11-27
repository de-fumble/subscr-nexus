import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SidebarInset } from "@/components/ui/sidebar";
import { VerifyTransactionCard } from "@/components/VerifyTransactionCard";
import { FloatingSupport } from "@/components/FloatingSupport";
import { PremiumLoader } from "@/components/PremiumLoader";
import { PageBody, PageHeader } from "@/components/pageKit";

interface Organization {
  id: string;
  org_name: string;
  email: string;
  logo_url?: string | null;
}

export default function DashboardVerify() {
  const navigate = useNavigate();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigate("/auth");
          return;
        }

        let orgData = null;
        const { data: ownedOrg } = await supabase
          .from("organizations")
          .select("id, org_name, email, logo_url")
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
              .select("id, org_name, email, logo_url")
              .eq("id", membership.org_id)
              .maybeSingle();
            orgData = staffOrg;
          }
        }

        if (!orgData) {
          toast.error("No organization found");
          navigate("/auth");
          return;
        }

        setOrganization(orgData);
      } catch (error) {
        console.error("Error:", error);
        toast.error("Failed to load data");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [navigate]);

  return (
    <SidebarInset className="flex flex-1 flex-col">
      <PageHeader title="Verify Transaction" />
      {loading ? (
        <PremiumLoader message="Loading" variant="form" />
      ) : (
        <PageBody narrow>
          <VerifyTransactionCard organization={organization} />
        </PageBody>
      )}
      <FloatingSupport />
    </SidebarInset>
  );
}
