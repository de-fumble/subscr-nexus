import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { AppShellOutlet, AppShellProvider } from "@/components/AppShell";

/**
 * DashboardLayout — wraps all protected dashboard routes with a single,
 * persistent SidebarProvider + AppSidebar so the sidebar state is never
 * reset when navigating between pages.
 *
 * Each child page only needs to render its own <SidebarInset> (or any
 * content inside the content area); the sidebar itself lives here. Page
 * changes cross-fade the content area only (see AppShellOutlet).
 */
export function DashboardLayout() {
  return (
    <AppShellProvider>
      <SidebarProvider>
        <div className="flex min-h-screen w-full bg-background">
          <AppSidebar />
          <SidebarInset className="flex-1 min-w-0">
            <AppShellOutlet />
          </SidebarInset>
        </div>
      </SidebarProvider>
    </AppShellProvider>
  );
}
