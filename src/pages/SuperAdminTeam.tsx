import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Calculator, Loader2, Megaphone, Server, UserPlus, Users, X } from "lucide-react";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { DEPARTMENT_DESCRIPTIONS, DEPARTMENT_LABELS, type SuperadminDepartment } from "@/lib/superadminPermissions";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { ConfirmDialog } from "@/components/AdminDialogs";
import { AdminPage, EmptyState, Initials, Panel, StatTile, formatDate, listDivider, rowPrimaryButton, type Tone } from "@/components/pageKit";
import { sheetFieldClass, sheetLabelClass } from "@/components/payments/paymentKit";
import { cn } from "@/lib/utils";

interface TeamMember {
  user_id: string;
  email: string;
  departments: SuperadminDepartment[];
  assigned_at: string;
}

const ALL_DEPARTMENTS: SuperadminDepartment[] = ["auditor", "it_admin", "marketing"];

const DEPARTMENT_META: Record<SuperadminDepartment, { icon: typeof Server; tone: Tone }> = {
  auditor: { icon: Calculator, tone: "info" },
  it_admin: { icon: Server, tone: "accent" },
  marketing: { icon: Megaphone, tone: "warning" },
};

export default function SuperAdminTeam() {
  const navigate = useNavigate();
  const { isSuperadmin, loading: authLoading, invokeSuperadmin, refreshAccess } = useSuperadmin();

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState<SuperadminDepartment>("auditor");
  const [removal, setRemoval] = useState<{ member: TeamMember; dept: SuperadminDepartment } | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!authLoading && !isSuperadmin) {
      navigate("/superadmin");
      toast.error("Only full superadmins can manage team roles.");
    }
  }, [authLoading, isSuperadmin, navigate]);

  const fetchTeam = useCallback(async () => {
    try {
      const data = await invokeSuperadmin("list_team_members");
      setMembers(data.members || []);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to load team");
    } finally {
      setLoading(false);
    }
  }, [invokeSuperadmin]);

  useEffect(() => {
    if (isSuperadmin) fetchTeam();
  }, [isSuperadmin, fetchTeam]);

  const handleAssign = async () => {
    const address = email.trim().toLowerCase();
    if (!address) return;
    setAssigning(true);
    try {
      await invokeSuperadmin("assign_department_role", { email: address, department });
      toast.success(`${address} is now ${DEPARTMENT_LABELS[department]}`);
      setEmail("");
      await fetchTeam();
      await refreshAccess();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to assign role");
    } finally {
      setAssigning(false);
    }
  };

  const handleRemove = async () => {
    if (!removal) return;
    setRemoving(true);
    try {
      await invokeSuperadmin("remove_department_role", { user_id: removal.member.user_id, department: removal.dept });
      toast.success(`${DEPARTMENT_LABELS[removal.dept]} role removed`);
      setRemoval(null);
      await fetchTeam();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to remove role");
    } finally {
      setRemoving(false);
    }
  };

  if (authLoading || loading) return <PremiumLoader fullScreen message="Loading team..." variant="list" />;
  if (!isSuperadmin) return null;

  return (
    <AdminPage title="Team & Roles" description="Give colleagues access to just the Core Panel sections their department needs.">
      <section className="stagger-rows grid gap-3 sm:grid-cols-3">
        {ALL_DEPARTMENTS.map((dept) => {
          const count = members.filter((m) => m.departments.includes(dept)).length;
          return (
            <StatTile
              key={dept}
              icon={DEPARTMENT_META[dept].icon}
              tone={DEPARTMENT_META[dept].tone}
              label={DEPARTMENT_LABELS[dept]}
              value={count}
              detail={DEPARTMENT_DESCRIPTIONS[dept]}
              onClick={() => setDepartment(dept)}
            />
          );
        })}
      </section>

      <Panel title="Add someone" subtitle="They need a Recurra account already. They'll only see their department's sections." divided>
        <form
          className="space-y-4 p-4 sm:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            handleAssign();
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor="team-email" className={sheetLabelClass}>
              Email
            </label>
            <input
              id="team-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              placeholder="colleague@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={sheetFieldClass}
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <span className={sheetLabelClass}>Department</span>
              <div className="-mx-1 overflow-x-auto px-1 scrollbar-hide">
                <SegmentedControl<SuperadminDepartment>
                  label="Department"
                  value={department}
                  onChange={setDepartment}
                  options={ALL_DEPARTMENTS.map((d) => ({ value: d, label: DEPARTMENT_LABELS[d] }))}
                />
              </div>
            </div>
            <button type="submit" disabled={assigning || !email.trim()} className={cn(rowPrimaryButton, "h-9 px-4 text-[13px]")}>
              {assigning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
              Give access
            </button>
          </div>
          <p className="text-[12px] text-black/45 dark:text-white/40">{DEPARTMENT_DESCRIPTIONS[department]}.</p>
        </form>
      </Panel>

      <Panel title="Team" subtitle={`${members.length} ${members.length === 1 ? "person" : "people"} with department access`} divided>
        {members.length === 0 ? (
          <EmptyState icon={Users} title="No one added yet" description="People you give a department role to appear here." />
        ) : (
          <ul className={cn("stagger-rows", listDivider)}>
            {members.map((member) => (
              <li key={member.user_id} className="flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Initials name={member.email} />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-black dark:text-white">{member.email}</p>
                    {member.assigned_at && <p className="text-[12px] text-black/45 dark:text-white/40">Added {formatDate(member.assigned_at)}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pl-12 sm:pl-0">
                  {member.departments.map((dept) => (
                    <span
                      key={dept}
                      className="inline-flex h-7 items-center gap-1 rounded-full bg-black/[0.05] pl-3 pr-1 text-[12px] font-medium text-black/75 dark:bg-white/[0.08] dark:text-white/75"
                    >
                      {DEPARTMENT_LABELS[dept]}
                      <button
                        onClick={() => setRemoval({ member, dept })}
                        aria-label={`Remove ${DEPARTMENT_LABELS[dept]} from ${member.email}`}
                        className="flex h-5 w-5 items-center justify-center rounded-full text-black/40 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:text-white/40 dark:hover:text-red-400"
                      >
                        <X className="h-3 w-3" strokeWidth={2.5} />
                      </button>
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <ConfirmDialog
        open={!!removal}
        onOpenChange={(open) => !open && !removing && setRemoval(null)}
        title={removal ? `Remove ${DEPARTMENT_LABELS[removal.dept]} access?` : ""}
        description={removal ? `${removal.member.email} will no longer see the ${DEPARTMENT_LABELS[removal.dept]} sections.` : undefined}
        confirmLabel="Remove"
        destructive
        loading={removing}
        onConfirm={handleRemove}
      />
    </AdminPage>
  );
}
