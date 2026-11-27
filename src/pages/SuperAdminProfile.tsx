import { useNavigate } from "react-router-dom";
import { Building2, LogOut, ShieldCheck } from "lucide-react";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { useAuth } from "@/hooks/useAuth";
import { PremiumLoader } from "@/components/PremiumLoader";
import { AdminPage, Initials, Panel, StatusPill, listDivider } from "@/components/pageKit";
import { DEPARTMENT_DESCRIPTIONS, DEPARTMENT_LABELS } from "@/lib/superadminPermissions";

export default function SuperAdminProfile() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { hasPanelAccess, isSuperadmin, departments, loading } = useSuperadmin();

  if (loading) return <PremiumLoader fullScreen message="Loading profile..." variant="form" />;
  if (!hasPanelAccess) return null;

  const email = user?.email ?? "";
  const roleLabel = isSuperadmin ? "Superadmin" : departments.map((d) => DEPARTMENT_LABELS[d]).join(" · ");
  const roles = isSuperadmin
    ? [{ label: "Superadmin", description: "Full access to every section of the Core Panel, including team and roles." }]
    : departments.map((d) => ({ label: DEPARTMENT_LABELS[d], description: DEPARTMENT_DESCRIPTIONS[d] }));

  return (
    <AdminPage title="Profile" description="Your Core Panel account and what it can reach." narrow>
      <Panel bodyClassName="flex flex-col items-center px-5 py-8 text-center">
        <Initials name={email} className="h-[72px] w-[72px] text-[24px]" />
        <p className="mt-4 max-w-full truncate text-[19px] font-semibold tracking-[-0.02em] text-black dark:text-white">{email}</p>
        <div className="mt-2">
          <StatusPill tone="accent">
            <ShieldCheck className="h-3 w-3" /> {roleLabel}
          </StatusPill>
        </div>
      </Panel>

      <Panel title="Access" subtitle="Set by a superadmin in Team & Roles" divided>
        <ul className={listDivider}>
          {roles.map((role) => (
            <li key={role.label} className="px-4 py-3.5 sm:px-5">
              <p className="text-[14px] font-medium text-black dark:text-white">{role.label}</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-black/50 dark:text-white/45">{role.description}</p>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Account" divided>
        <dl className={listDivider}>
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
            <dt className="text-[13px] text-black/50 dark:text-white/45">Email</dt>
            <dd className="min-w-0 truncate text-[13px] font-medium text-black dark:text-white">{email}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
            <dt className="text-[13px] text-black/50 dark:text-white/45">Last signed in</dt>
            <dd className="text-[13px] font-medium text-black tabular-nums dark:text-white">
              {user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—"}
            </dd>
          </div>
        </dl>
        <p className="border-t border-black/[0.05] px-4 py-3 text-[12px] text-black/40 sm:px-5 dark:border-white/[0.06] dark:text-white/35">
          To change your email, ask a superadmin.
        </p>
      </Panel>

      <Panel bodyClassName={listDivider}>
        <button onClick={() => navigate("/dashboard")} className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-[14px] font-medium text-black transition-colors hover:bg-black/[0.018] sm:px-5 dark:text-white dark:hover:bg-white/[0.025]">
          <Building2 className="h-4 w-4 text-black/40 dark:text-white/40" /> Organisation view
        </button>
        <button onClick={() => signOut()} className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-[14px] font-medium text-red-600 transition-colors hover:bg-red-500/[0.04] sm:px-5 dark:text-red-400">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </Panel>
    </AdminPage>
  );
}
