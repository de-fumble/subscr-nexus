import { PremiumLoader } from "@/components/PremiumLoader";

/*
 * Named loading states for specific pages. Inside the signed-in layout each one is a
 * skeleton shaped like its page; outside it, the branded loader.
 */

interface DashboardSkeletonProps {
  showSidebar?: boolean;
}

export function DashboardSkeleton(_props: DashboardSkeletonProps) {
  return <PremiumLoader variant="dashboard" message="Loading dashboard" size="lg" />;
}

export function PageLoadingSkeleton() {
  return <PremiumLoader variant="list" message="Loading" size="lg" />;
}

export function SettingsPageSkeleton() {
  return <PremiumLoader variant="form" message="Loading settings" size="lg" />;
}

export function AnalyticsPageSkeleton() {
  return <PremiumLoader variant="analytics" message="Loading analytics" size="lg" />;
}

export function ProfilePageSkeleton() {
  return <PremiumLoader variant="form" message="Loading profile" size="lg" />;
}

export function PlansPageSkeleton() {
  return <PremiumLoader variant="cards" message="Loading plans" size="lg" />;
}

export function SubscribersPageSkeleton() {
  return <PremiumLoader variant="list" message="Loading subscribers" size="lg" />;
}
