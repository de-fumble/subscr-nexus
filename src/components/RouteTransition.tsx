import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Signed-in app areas keep their own persistent layout (sidebar, header), so they
// are not re-animated on every click; only public pages get the page transition.
const APP_PREFIXES = ["/dashboard", "/plans", "/payments", "/superadmin"];

const isAppRoute = (pathname: string) =>
  APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Scrolls the page to an element with our own eased animation, so the feel is the
 * same in every browser. Stops if the user scrolls themselves. Returns a cancel function.
 */
function glideTo(target: HTMLElement) {
  const offset = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const startY = window.scrollY;
  const endY = Math.max(0, target.getBoundingClientRect().top + startY - offset);
  const distance = endY - startY;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || Math.abs(distance) < 2) {
    window.scrollTo(0, endY);
    return () => {};
  }

  // Longer trips take a little longer, within sensible bounds
  const duration = Math.min(1100, Math.max(450, Math.abs(distance) * 0.35));
  const startTime = performance.now();
  let frame = 0;
  let stopped = false;

  const stop = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
  };
  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("touchstart", stop, { passive: true });

  const step = (now: number) => {
    if (stopped) return;
    const t = Math.min(1, (now - startTime) / duration);
    window.scrollTo(0, startY + distance * easeInOutCubic(t));
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  frame = requestAnimationFrame(step);

  return stop;
}

/**
 * Wraps <Routes>. On public pages each navigation fades the new page in,
 * starts it at the top, and smooth-scrolls to the section when the link has a #hash.
 */
export function RouteTransition({ children }: { children: React.ReactNode }) {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const inApp = isAppRoute(pathname);

  useEffect(() => {
    if (inApp) return;

    if (hash) {
      // Wait a frame so a freshly mounted page has its sections in the DOM
      let cancel = () => {};
      const frame = requestAnimationFrame(() => {
        const target = document.getElementById(hash.slice(1));
        if (target) cancel = glideTo(target);
      });
      return () => {
        cancelAnimationFrame(frame);
        cancel();
      };
    }

    // Leave the browser's own scroll restoration alone on back/forward
    if (navigationType !== "POP") {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
  }, [pathname, hash, inApp, navigationType]);

  if (inApp) return <>{children}</>;

  return (
    <div key={pathname} className="route-enter">
      {children}
    </div>
  );
}
