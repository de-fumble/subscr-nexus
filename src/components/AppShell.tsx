import { createContext, useContext, useLayoutEffect, type ReactNode, type RefObject } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";

/**
 * Marks the signed-in layouts (org dashboard, core panel). Inside them, page-level
 * loading renders a content skeleton under the persistent sidebar instead of a
 * full-screen spinner, so the chrome never disappears while a page fetches.
 */
const AppShellContext = createContext(false);

export function AppShellProvider({ children }: { children: ReactNode }) {
  return <AppShellContext.Provider value>{children}</AppShellContext.Provider>;
}

export const useInAppShell = () => useContext(AppShellContext);

/**
 * The routed page inside a signed-in layout. Each navigation cross-fades the content
 * area and opens the new page at the top; Back/Forward keep the browser's own
 * scroll restoration.
 *
 * @param scrollRoot the layout's scrolling element, when it isn't the window
 */
export function AppShellOutlet({ scrollRoot }: { scrollRoot?: RefObject<HTMLElement> }) {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (navigationType === "POP") return;
    const root = scrollRoot?.current;
    if (root) root.scrollTop = 0;
    else window.scrollTo(0, 0);
    // Only a change of page should reset the scroll position
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div key={pathname} className="app-route-enter">
      <Outlet />
    </div>
  );
}
