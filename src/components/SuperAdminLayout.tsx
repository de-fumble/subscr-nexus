import { useEffect, useRef, useState, type RefObject } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { LaunchScreen } from "@/components/LaunchScreen";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { SuperAdminSidebar } from "@/components/SuperAdminSidebar";
import { AppShellOutlet, AppShellProvider } from "@/components/AppShell";
import { fallbackRoute } from "@/components/SuperAdminRouteGuard";
import { sectionForPath } from "@/lib/superadminNav";
import { APPLE_FONT } from "@/lib/appleLayout";
import { cn } from "@/lib/utils";

/**
 * True once the page's large title (data-page-title) has scrolled under the
 * header, so the header can take over the title, as iOS navigation bars do.
 */
function useTitleScrolledAway(scrollRoot: RefObject<HTMLElement>, pathname: string) {
  const [away, setAway] = useState(false);

  useEffect(() => {
    setAway(false);
    const root = scrollRoot.current;
    if (!root || typeof IntersectionObserver === "undefined") return;

    let observer: IntersectionObserver | undefined;
    let frame = 0;
    let attempts = 0;
    // The page renders its title once its data has loaded, so look for it until it appears
    const attach = () => {
      const title = root.querySelector("[data-page-title]");
      if (!title) {
        if (attempts++ < 240) frame = requestAnimationFrame(attach);
        return;
      }
      observer = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting), {
        root,
        rootMargin: "-56px 0px 0px 0px",
        threshold: 0,
      });
      observer.observe(title);
    };
    attach();

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [scrollRoot, pathname]);

  return away;
}

function SuperAdminHeader({ scrollRoot }: { scrollRoot: RefObject<HTMLElement> }) {
  const { pathname } = useLocation();
  const section = sectionForPath(pathname);
  const away = useTitleScrolledAway(scrollRoot, pathname);

  return (
    <header
      className={cn(
        "sticky top-0 z-10 flex h-14 w-full shrink-0 items-center gap-3 border-b bg-[#f5f5f7]/80 px-3 backdrop-blur-xl backdrop-saturate-150 transition-[border-color] duration-200 sm:px-4 dark:bg-black/80",
        away ? "border-black/[0.06] dark:border-white/[0.06]" : "border-transparent",
      )}
      style={{ fontFamily: APPLE_FONT }}
    >
      <SidebarTrigger className="shrink-0 opacity-50 transition-opacity hover:opacity-100" />
      <div className="relative h-5 min-w-0 flex-1">
        <span
          className={cn(
            "absolute inset-0 truncate text-[13px] font-medium leading-5 text-black/40 transition-[opacity,transform] duration-200 ease-apple dark:text-white/40",
            away ? "-translate-y-1 opacity-0" : "opacity-100",
          )}
        >
          Core Panel
        </span>
        <span
          aria-hidden={!away}
          className={cn(
            "absolute inset-0 truncate text-[15px] font-semibold leading-5 tracking-[-0.01em] text-black transition-[opacity,transform] duration-200 ease-apple dark:text-white",
            away ? "opacity-100" : "translate-y-1 opacity-0",
          )}
        >
          {section?.title ?? "Core Panel"}
        </span>
      </div>
    </header>
  );
}

/**
 * Core-panel shell. Access is checked once here (session via ProtectedRoute in App,
 * panel access + per-section permission here), then re-evaluated on each navigation
 * without remounting, so moving between sections never chains loading screens.
 */
export function SuperAdminLayout() {
  const { hasPanelAccess, loading, canAccess, isSuperadmin, departments } = useSuperadmin();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const scrollRoot = useRef<HTMLDivElement>(null);
  const allowed = !loading && hasPanelAccess && canAccess(pathname);

  useEffect(() => {
    if (loading) return;

    if (!hasPanelAccess) {
      navigate("/dashboard");
      return;
    }

    if (!canAccess(pathname)) {
      toast.error("Access denied. You don't have permission for this section.");
      navigate(fallbackRoute(isSuperadmin, departments.length, canAccess), { replace: true });
    }
  }, [loading, hasPanelAccess, canAccess, pathname, navigate, isSuperadmin, departments]);

  if (loading) {
    return <LaunchScreen caption="Opening core panel" />;
  }

  if (!hasPanelAccess) return null;

  return (
    <AppShellProvider>
      <SidebarProvider>
        <div className="flex h-[100dvh] w-full overflow-hidden bg-[#f5f5f7] dark:bg-black">
          <SuperAdminSidebar />

          <SidebarInset ref={scrollRoot} className="flex-1 overflow-y-auto overflow-x-hidden bg-[#f5f5f7] dark:bg-black">
            <SuperAdminHeader scrollRoot={scrollRoot} />
            {allowed && <AppShellOutlet scrollRoot={scrollRoot} />}
          </SidebarInset>
        </div>
      </SidebarProvider>
    </AppShellProvider>
  );
}
