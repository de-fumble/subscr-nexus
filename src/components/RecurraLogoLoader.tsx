import { cn } from "@/lib/utils";
import logoImage from "@/assets/logo.svg";

interface RecurraLogoLoaderProps {
  message?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  fullScreen?: boolean;
}

const sizeMap = {
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-14 w-14",
};

/** Hairline ring with a single rotating arc. Inherits its size from className. */
export function LoaderRing({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={cn("animate-spin [animation-duration:900ms] text-foreground", className)}
    >
      <circle cx="24" cy="24" r="22" stroke="currentColor" strokeOpacity="0.1" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <path d="M24 2a22 22 0 0 1 22 22" stroke="hsl(var(--accent))" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * The one loading state used across the app: the Recurra mark inside a hairline
 * ring, with an optional short caption underneath.
 */
export function RecurraLogoLoader({
  message,
  size = "md",
  className,
  fullScreen = true,
}: RecurraLogoLoaderProps) {
  // Captions are shown without a trailing ellipsis so every screen reads the same
  const caption = message?.replace(/(\.{3}|…)\s*$/, "").trim();

  const loader = (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center gap-4 animate-in fade-in duration-300", className)}
    >
      <div className={cn("relative", sizeMap[size])}>
        <LoaderRing className="absolute inset-0 h-full w-full" />
        <img
          src={logoImage}
          alt=""
          className="absolute inset-0 m-auto h-[46%] w-[46%] rounded-[28%] object-cover"
        />
      </div>
      {caption ? (
        <p className="text-[13px] font-medium tracking-tight text-muted-foreground">{caption}</p>
      ) : (
        <span className="sr-only">Loading</span>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        {loader}
      </div>
    );
  }

  return <div className="flex items-center justify-center py-12">{loader}</div>;
}
