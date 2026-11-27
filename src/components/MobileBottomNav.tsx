import { LayoutDashboard, CreditCard, AlertTriangle, CheckCircle, Settings } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "Home", icon: LayoutDashboard, url: "/dashboard" },
  { label: "Plans", icon: CreditCard, url: "/plans" },
  { label: "Failed", icon: AlertTriangle, url: "/dashboard/failed-payments" },
  { label: "Verify", icon: CheckCircle, url: "/dashboard/verify" },
  { label: "Settings", icon: Settings, url: "/dashboard/settings" },
];

/** Every route rendered inside DashboardLayout */
const APP_PREFIXES = ["/dashboard", "/plans", "/payments"];

const isActive = (url: string, pathname: string) =>
  pathname === url || (url !== "/dashboard" && pathname.startsWith(url + "/"));

/**
 * Phone tab bar for the org dashboard: a floating frosted capsule with a pill that
 * glides to the selected tab. Sits above the home indicator via the safe-area inset.
 */
export function MobileBottomNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const onAppRoute = APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (!onAppRoute) return null;

  const activeIndex = navItems.findIndex((item) => isActive(item.url, pathname));

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 md:hidden rounded-full border border-white/70 bg-white/75 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.25),0_0_0_0.5px_rgba(0,0,0,0.06)] backdrop-blur-2xl backdrop-saturate-[1.8] animate-in fade-in slide-in-from-bottom-4 duration-500 ease-apple"
      >
        <div className="relative flex h-[60px] items-stretch px-1.5">
          {/* Selection pill, one tab wide, glides between tabs */}
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-y-1.5 left-1.5 rounded-full bg-black/[0.06] transition-[transform,opacity] duration-500 ease-spring motion-reduce:transition-none",
              activeIndex < 0 && "opacity-0",
            )}
            style={{
              width: `calc((100% - 0.75rem) / ${navItems.length})`,
              transform: `translateX(${Math.max(activeIndex, 0) * 100}%)`,
            }}
          />
          {navItems.map((item, index) => {
            const active = index === activeIndex;
            return (
              <button
                key={item.url}
                data-tour={`mnav:${item.url}`}
                type="button"
                onClick={() => navigate(item.url)}
                aria-current={active ? "page" : undefined}
                className="group relative z-10 flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <span className="flex flex-col items-center gap-0.5 transition-transform duration-200 ease-apple group-active:scale-90">
                  <item.icon
                    className={cn("h-[20px] w-[20px] transition-colors duration-200", active ? "text-accent" : "text-black/45")}
                    strokeWidth={active ? 2.25 : 1.9}
                  />
                  <span
                    className={cn(
                      "text-[10px] tracking-[-0.005em] transition-colors duration-200",
                      active ? "font-semibold text-accent" : "font-medium text-black/50",
                    )}
                  >
                    {item.label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>
      {/* Keeps the end of the page clear of the floating bar */}
      <div aria-hidden="true" className="h-[calc(5.5rem+env(safe-area-inset-bottom))] md:hidden" />
    </>
  );
}
