import {
  Ban,
  Building2,
  Clock,
  Edit3,
  FileCheck,
  FileText,
  Key,
  LayoutDashboard,
  Mail,
  Megaphone,
  Scale,
  ShieldAlert,
  UserIcon,
  Users,
  Webhook,
  type LucideIcon,
} from "lucide-react";

export interface SuperadminSection {
  title: string;
  href: string;
  icon: LucideIcon;
  /** One line shown in the collapsed-sidebar tooltip */
  hint: string;
  /** Hidden from the sidebar (reached from elsewhere), still titled in the header */
  hidden?: boolean;
}

/** Core-panel sections, grouped as they appear in the sidebar */
export const SUPERADMIN_NAV: { label: string; items: SuperadminSection[] }[] = [
  {
    label: "Platform",
    items: [{ title: "Overview", href: "/superadmin", icon: LayoutDashboard, hint: "Volume, growth and what needs attention" }],
  },
  {
    label: "Tenants",
    items: [
      { title: "Organizations", href: "/superadmin/organizations", icon: Building2, hint: "Every business on Recurra" },
      { title: "KYC", href: "/superadmin/kyc", icon: FileCheck, hint: "Review identity documents" },
      { title: "Licenses", href: "/superadmin/licenses", icon: Key, hint: "Licence keys and renewals" },
      { title: "Name Changes", href: "/superadmin/name-changes", icon: Edit3, hint: "Requests to rename an organisation", hidden: true },
    ],
  },
  {
    label: "Requests",
    items: [
      { title: "Payouts", href: "/superadmin/payouts", icon: Clock, hint: "Approve and settle payouts" },
      { title: "Deletions", href: "/superadmin/deletions", icon: ShieldAlert, hint: "Account deletion requests" },
      { title: "Appeals", href: "/superadmin/appeals", icon: Scale, hint: "Suspension appeals" },
      { title: "Defaulters", href: "/superadmin/defaulters", icon: Ban, hint: "Subscribers behind on payments" },
    ],
  },
  {
    label: "Operations",
    items: [
      { title: "API Management", href: "/superadmin/api-keys", icon: Webhook, hint: "Gateway keys and webhooks" },
      { title: "Email History", href: "/superadmin/email-history", icon: Mail, hint: "Every email the platform sent" },
      { title: "Onboarding", href: "/superadmin/onboarding", icon: Megaphone, hint: "Sign-up funnel and nudges" },
      { title: "Logs", href: "/superadmin/logs", icon: FileText, hint: "Audit trail of admin actions" },
    ],
  },
  {
    label: "Admin",
    items: [
      { title: "Team & Roles", href: "/superadmin/team", icon: Users, hint: "Core-panel members and departments" },
      { title: "Profile", href: "/superadmin/profile", icon: UserIcon, hint: "Your account" },
    ],
  },
];

const ALL_SECTIONS = SUPERADMIN_NAV.flatMap((group) => group.items);

/** The section a core-panel path belongs to (organisation pages count as Organizations) */
export function sectionForPath(pathname: string): SuperadminSection | undefined {
  if (pathname.startsWith("/superadmin/organization/")) {
    return ALL_SECTIONS.find((s) => s.href === "/superadmin/organizations");
  }
  return ALL_SECTIONS.find((s) => s.href === pathname);
}
