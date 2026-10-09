import { cn } from "@/lib/utils";
import { LoaderRing, RecurraLogoLoader } from "@/components/RecurraLogoLoader";

interface PremiumLoaderProps {
  message?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  fullScreen?: boolean;
}

export function PremiumLoader({ 
  message, 
  size = "md", 
  className,
  fullScreen = true 
}: PremiumLoaderProps) {
  return (
    <RecurraLogoLoader
      message={message}
      size={size}
      className={className}
      fullScreen={fullScreen}
    />
  );
}

/** Ring-only spinner for cards, dialogs and other small areas */
export function PremiumSpinner({ className }: { className?: string }) {
  return <LoaderRing className={cn("h-4 w-4", className)} />;
}

/** Full-viewport overlay version, for transitions that sit on top of the current page */
export function PremiumLoaderOverlay({ message }: { message?: string }) {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/90 backdrop-blur-sm animate-in fade-in duration-300">
      <RecurraLogoLoader message={message} fullScreen={false} />
    </div>
  );
}
