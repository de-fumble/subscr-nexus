import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { toast } from "sonner";

interface SuperAdminRouteGuardProps {
  children: React.ReactNode;
}

/**
 * Standalone permission guard for a single core-panel page.
 * Routes under SuperAdminLayout don't need it: the layout runs the same check once
 * and re-evaluates it on every navigation without remounting.
 */
export function SuperAdminRouteGuard({ children }: SuperAdminRouteGuardProps) {
  const { hasPanelAccess, canAccess, loading, departments, isSuperadmin } = useSuperadmin();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;

    if (!hasPanelAccess) {
      navigate("/dashboard");
      return;
    }

    if (!canAccess(location.pathname)) {
      toast.error("Access denied. You don't have permission for this section.");
      navigate(fallbackRoute(isSuperadmin, departments.length, canAccess));
    }
  }, [loading, hasPanelAccess, canAccess, location.pathname, navigate, isSuperadmin, departments]);

  if (loading) {
    return <PremiumLoader fullScreen message="Checking permissions..." />;
  }

  if (!hasPanelAccess || !canAccess(location.pathname)) {
    return null;
  }

  return <>{children}</>;
}

/** Where to send someone who opened a section their departments don't cover */
export function fallbackRoute(isSuperadmin: boolean, departmentCount: number, canAccess: (path: string) => boolean) {
  if (isSuperadmin) return "/superadmin";
  return departmentCount > 0 ? getFirstAccessibleRoute(canAccess) : "/dashboard";
}

function getFirstAccessibleRoute(canAccess: (path: string) => boolean): string {
  const candidates = [
    "/superadmin/onboarding",
    "/superadmin/email-history",
    "/superadmin/api-keys",
    "/superadmin/licenses",
    "/superadmin/payouts",
    "/superadmin/logs",
    "/superadmin/kyc",
    "/superadmin/organizations",
    "/superadmin",
  ];
  return candidates.find(canAccess) ?? "/dashboard";
}
