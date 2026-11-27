import { useSuperadmin } from "@/hooks/useSuperadmin";
import { AuditLogViewer } from "@/components/AuditLogViewer";
import { PremiumLoader } from "@/components/PremiumLoader";
import { AdminPage } from "@/components/pageKit";

export default function SuperAdminLogs() {
  const { hasPanelAccess, loading } = useSuperadmin();

  if (loading) return <PremiumLoader fullScreen message="Loading logs..." variant="list" />;
  // SuperAdminRouteGuard redirects people without access
  if (!hasPanelAccess) return null;

  return (
    <AdminPage title="Logs" description="Every action taken across the platform, newest first. Logs clear after 72 hours unless retention is paused.">
      <AuditLogViewer isSuperadmin showRetentionControls />
    </AdminPage>
  );
}
