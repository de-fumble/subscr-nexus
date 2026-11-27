import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Kept for compatibility; every variant now shares the one synchronized sheen (`.skeleton` in index.css) */
  variant?: "default" | "glass" | "shimmer" | "pulse-glow";
}

function Skeleton({ className, variant = "default", ...props }: SkeletonProps) {
  return <div className={cn("skeleton", variant === "default" ? "rounded-md" : "rounded-lg", className)} {...props} />;
}

const surface = "rounded-2xl bg-white shadow-[0_1px_4px_rgba(0,0,0,0.06),0_0_0_0.5px_rgba(0,0,0,0.05)]";

// Fixed proportions so placeholders never shift between renders
const BAR_HEIGHTS = [38, 52, 44, 66, 58, 72, 50, 64, 80, 62, 74, 86];

function SkeletonCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(surface, "p-6 space-y-4", className)} {...props}>
      <div className="flex items-center gap-4">
        <Skeleton className="h-12 w-12 rounded-xl" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-1/3 rounded-full" />
          <Skeleton className="h-3 w-1/2 rounded-full" />
        </div>
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3 w-full rounded-full" />
        <Skeleton className="h-3 w-4/5 rounded-full" />
      </div>
    </div>
  );
}

function SkeletonStatCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(surface, "p-6 space-y-4", className)} {...props}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-8 w-8 rounded-lg" />
      </div>
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-3 w-20 rounded-full" />
    </div>
  );
}

function SkeletonTable({ rows = 5, className, ...props }: React.HTMLAttributes<HTMLDivElement> & { rows?: number }) {
  return (
    <div className={cn(surface, "overflow-hidden", className)} {...props}>
      <div className="flex gap-4 p-4 border-b border-black/[0.04]">
        <Skeleton className="h-3 w-24 rounded-full" />
        <Skeleton className="h-3 w-32 flex-1 rounded-full" />
        <Skeleton className="h-3 w-20 rounded-full" />
        <Skeleton className="h-3 w-16 rounded-full" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4 border-b border-black/[0.04] last:border-0">
          <Skeleton className="h-3 w-24 rounded-full" />
          <Skeleton className="h-3 flex-1 rounded-full" />
          <Skeleton className="h-3 w-20 rounded-full" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function SkeletonChart({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(surface, "p-6 space-y-4", className)} {...props}>
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="h-3 w-48 rounded-full" />
        </div>
        <Skeleton className="h-8 w-28 rounded-full" />
      </div>
      <div className="h-64 flex items-end gap-2 pt-4">
        {BAR_HEIGHTS.map((height, i) => (
          <Skeleton key={i} className="flex-1 max-w-6 mx-auto rounded-t-[4px] rounded-b-none" style={{ height: `${height}%` }} />
        ))}
      </div>
    </div>
  );
}

function SkeletonAvatar({ size = "default", className, ...props }: React.HTMLAttributes<HTMLDivElement> & { size?: "sm" | "default" | "lg" }) {
  const sizes = {
    sm: "h-8 w-8",
    default: "h-10 w-10",
    lg: "h-16 w-16",
  };

  return <Skeleton className={cn("rounded-full", sizes[size], className)} {...props} />;
}

function SkeletonBadge({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <Skeleton className={cn("h-6 w-16 rounded-full", className)} {...props} />;
}

function SkeletonButton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <Skeleton className={cn("h-10 w-24 rounded-full", className)} {...props} />;
}

function SkeletonInput({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <Skeleton className={cn("h-10 w-full rounded-[10px]", className)} {...props} />;
}

export {
  Skeleton,
  SkeletonCard,
  SkeletonStatCard,
  SkeletonTable,
  SkeletonChart,
  SkeletonAvatar,
  SkeletonBadge,
  SkeletonButton,
  SkeletonInput,
};
