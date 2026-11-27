import { LayoutGrid, LogOut } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { SidebarNavMenuItem } from "@/components/AppSidebar";
import { useAuth } from "@/hooks/useAuth";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { canAccessRoute, DEPARTMENT_LABELS } from "@/lib/superadminPermissions";
import { SUPERADMIN_NAV, sectionForPath } from "@/lib/superadminNav";
import { cn } from "@/lib/utils";

const FULL_ONLY = new Set(["/superadmin/team"]);

/**
 * Core-panel navigation. Shares its items, motion and tooltips with the
 * organisation sidebar so the two read as one product; the header marks it as
 * the admin side with a "Core" badge.
 */
export function SuperAdminSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { open, isMobile, openMobile, setOpenMobile } = useSidebar();
  const isExpanded = isMobile ? openMobile : open;

  const { signOut, user } = useAuth();
  const { isSuperadmin, departments } = useSuperadmin();

  const groups = SUPERADMIN_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.hidden) return false;
      if (FULL_ONLY.has(item.href) && !isSuperadmin) return false;
      return canAccessRoute(item.href, isSuperadmin, departments);
    }),
  })).filter((group) => group.items.length > 0);

  const current = sectionForPath(location.pathname);
  const go = (url: string) => {
    navigate(url);
    if (isMobile) setOpenMobile(false);
  };

  const roleLabel = isSuperadmin ? "Superadmin" : departments.map((d) => DEPARTMENT_LABELS[d]).join(" · ") || "Core panel";
  const email = user?.email || "";

  return (
    <Sidebar collapsible="icon" className="border-r border-border/20 bg-background/80 backdrop-blur-md">
      <SidebarContent className="px-2">
        <SidebarGroup className="pt-4">
          <div className={cn("mb-2 flex items-center gap-3 px-2 py-2", isExpanded ? "justify-start" : "justify-center")}>
            <div
              className={cn(
                "relative flex items-center gap-3 overflow-hidden",
                isExpanded && "w-full rounded-xl border border-sidebar-border/50 bg-gradient-to-b from-sidebar-accent/50 to-sidebar-accent/30 p-2 shadow-sm",
              )}
            >
              <div className="relative shrink-0">
                <img src="/sidebar-logo.png" alt="Recurra" className="h-9 w-9 scale-110 rounded-full object-cover shadow-sm ring-2 ring-background" />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-emerald-500" />
              </div>
              {isExpanded && (
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-lg font-bold tracking-wider text-white">RECURRA</span>
                  <span className="rounded-full bg-[#F6A04D]/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F6C08D]">
                    Core
                  </span>
                </div>
              )}
            </div>
          </div>
        </SidebarGroup>

        {isExpanded && <Separator className="mx-2 my-2 bg-border/30" />}

        {groups.map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-white/50">
              {isExpanded ? group.label : ""}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="space-y-0.5">
                {group.items.map((item) => (
                  <SidebarNavMenuItem
                    key={item.href}
                    item={{ title: item.title, icon: item.icon, url: item.href, badge: item.hint }}
                    isExpanded={isExpanded}
                    isActive={current?.href === item.href}
                    onNavigate={go}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="p-2">
        <div className={cn("rounded-lg border border-white/15 bg-white/10", isExpanded ? "p-2.5" : "p-2")}>
          <SidebarMenu>
            <SidebarMenuItem>
              <div className={cn("mb-2 flex items-center gap-2.5", !isExpanded && "justify-center")}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-medium text-white ring-1 ring-white/30">
                  {email.charAt(0).toUpperCase() || "A"}
                </span>
                {isExpanded && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-white">{roleLabel}</p>
                    <p className="truncate text-[11px] text-white/60">{email}</p>
                  </div>
                )}
              </div>
            </SidebarMenuItem>
            <SidebarNavMenuItem
              item={{ title: "Organisation view", icon: LayoutGrid, url: "/dashboard", badge: "Back to your organisation dashboard" }}
              isExpanded={isExpanded}
              isActive={false}
              onNavigate={go}
            />
            <SidebarNavMenuItem
              item={{
                title: "Sign Out",
                icon: LogOut,
                badge: "End your session on this device",
                onClick: signOut,
                buttonClassName: "hover:!bg-red-500/20 hover:!text-red-300 text-[13px]",
              }}
              isExpanded={isExpanded}
              isActive={false}
              onNavigate={go}
            />
          </SidebarMenu>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
