import { cn } from "@/lib/utils";
import { LoaderRing, RecurraLogoLoader } from "@/components/RecurraLogoLoader";
import { useInAppShell } from "@/components/AppShell";
import { PageSkeleton, skeletonVariantFor, type PageSkeletonVariant } from "@/components/PageSkeleton";

interface PremiumLoaderProps {
  message?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  fullScreen?: boolean;
  /** Skeleton shape when shown inside the signed-in layout; guessed from `message` otherwise */
  variant?: PageSkeletonVariant;
}

/**
 * Page-level loading state.
 * - Inside the dashboard / core-panel layout: a content-shaped skeleton under the
 *   persistent sidebar and header, so navigation never blanks the screen.
 * - Elsewhere (checkout, public pages, first boot): the branded Recurra mark.
 * `fullScreen={false}` always gives the compact inline loader.
 */
export function PremiumLoader({ message, size = "md", className, fullScreen = true, variant }: PremiumLoaderProps) {
  const inShell = useInAppShell();

  if (inShell && fullScreen) {
    return <PageSkeleton variant={variant ?? skeletonVariantFor(message)} label={message} />;
  }

  return <RecurraLogoLoader message={message} size={size} className={className} fullScreen={fullScreen} />;
}

/** Ring-only spinner for cards, dialogs and other small areas */
export function PremiumSpinner({ className }: { className?: string }) {
  return <LoaderRing className={cn("h-4 w-4", className)} />;
}

/** Full-viewport overlay version, for transitions that sit on top of the current page */
export function PremiumLoaderOverlay({ message }: { message?: string }) {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-md animate-in fade-in duration-300 ease-apple">
      <RecurraLogoLoader message={message} fullScreen={false} />
    </div>
  );
}
