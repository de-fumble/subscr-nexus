import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle, CheckCircle2, Scale, XCircle } from "lucide-react";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { ReasonDialog } from "@/components/AdminDialogs";
import {
  AdminPage,
  EmptyState,
  Initials,
  Panel,
  StatusPill,
  formatDate,
  listDivider,
  rowPositiveButton,
  rowSecondaryButton,
  titleCase,
  toneForStatus,
} from "@/components/pageKit";
import { cn } from "@/lib/utils";

interface Appeal {
  id: string;
  org_id: string;
  appeal_reason: string;
  status: string;
  admin_notes: string | null;
  created_at: string;
  organizations: {
    org_name: string;
    email: string;
    suspension_reason: string | null;
  };
}

type View = "pending" | "processed";

export default function SuperAdminAppeals() {
  const { hasPanelAccess, loading: authLoading, invokeSuperadmin } = useSuperadmin();
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [selectedAppeal, setSelectedAppeal] = useState<Appeal | null>(null);
  const [actionType, setActionType] = useState<"approve" | "reject" | null>(null);
  const [view, setView] = useState<View>("pending");

  useEffect(() => {
    if (hasPanelAccess) fetchAppeals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPanelAccess]);

  const fetchAppeals = async () => {
    try {
      const data = await invokeSuperadmin("get_suspension_appeals");
      setAppeals(data.appeals || []);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to fetch appeals");
    } finally {
      setLoading(false);
    }
  };

  const close = () => {
    setSelectedAppeal(null);
    setActionType(null);
  };

  const handleAction = async (notes: string) => {
    if (!selectedAppeal || !actionType) return;
    setProcessing(true);
    try {
      await invokeSuperadmin(actionType === "approve" ? "approve_appeal" : "reject_appeal", {
        appeal_id: selectedAppeal.id,
        admin_notes: notes || undefined,
      });
      toast.success(actionType === "approve" ? "Appeal approved. The organisation has been restored." : "Appeal rejected");
      close();
      fetchAppeals();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || `Failed to ${actionType} appeal`);
    } finally {
      setProcessing(false);
    }
  };

  if (authLoading || loading) return <PremiumLoader fullScreen message="Loading appeals..." variant="list" />;
  if (!hasPanelAccess) return null;

  const pendingAppeals = appeals.filter((a) => a.status === "pending");
  const processedAppeals = appeals.filter((a) => a.status !== "pending");
  const list = view === "pending" ? pendingAppeals : processedAppeals;

  return (
    <AdminPage title="Appeals" description="Suspended organisations asking to be reinstated. Read both sides, then decide.">
      <SegmentedControl<View>
        label="Appeals"
        value={view}
        onChange={setView}
        options={[
          { value: "pending", label: `Pending ${pendingAppeals.length}` },
          { value: "processed", label: `Decided ${processedAppeals.length}` },
        ]}
        className="[&_button]:px-4 [&_button]:py-1.5 [&_button]:text-[12px]"
      />

      <Panel>
        {list.length === 0 ? (
          <EmptyState
            icon={view === "pending" ? CheckCircle2 : Scale}
            tone={view === "pending" ? "positive" : "neutral"}
            title={view === "pending" ? "No appeals to review" : "No decisions yet"}
            description={view === "pending" ? "When a suspended organisation appeals, it will appear here." : "Appeals you approve or reject are kept here."}
          />
        ) : (
          <ul key={view} className={cn("stagger-rows", listDivider)}>
            {list.map((appeal) => (
              <li key={appeal.id} className="px-4 py-4 sm:px-5">
                <div className="flex items-start gap-3">
                  <Initials name={appeal.organizations?.org_name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-black dark:text-white">{appeal.organizations?.org_name}</p>
                        <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                          {appeal.organizations?.email} · {formatDate(appeal.created_at)}
                        </p>
                      </div>
                      {appeal.status !== "pending" && <StatusPill tone={toneForStatus(appeal.status)}>{titleCase(appeal.status)}</StatusPill>}
                    </div>

                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-[12px] bg-red-500/[0.05] px-3.5 py-2.5 dark:bg-red-500/10">
                        <p className="text-[11px] font-medium text-red-600/80 dark:text-red-400/80">Why they were suspended</p>
                        <p className="mt-0.5 text-[13px] leading-relaxed text-black/70 dark:text-white/65">
                          {appeal.organizations?.suspension_reason || "No reason recorded"}
                        </p>
                      </div>
                      <div className="rounded-[12px] bg-black/[0.03] px-3.5 py-2.5 dark:bg-white/[0.05]">
                        <p className="text-[11px] font-medium text-black/45 dark:text-white/45">Their appeal</p>
                        <p className="mt-0.5 text-[13px] leading-relaxed text-black/75 dark:text-white/70">{appeal.appeal_reason}</p>
                      </div>
                    </div>

                    {appeal.admin_notes && (
                      <p className="mt-2 text-[12px] text-black/50 dark:text-white/45">
                        <span className="font-medium text-black/65 dark:text-white/60">Your note:</span> {appeal.admin_notes}
                      </p>
                    )}

                    {appeal.status === "pending" && (
                      <div className="mt-3 flex justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedAppeal(appeal);
                            setActionType("reject");
                          }}
                          className={rowSecondaryButton}
                        >
                          <XCircle className="h-3.5 w-3.5" /> Keep suspended
                        </button>
                        <button
                          onClick={() => {
                            setSelectedAppeal(appeal);
                            setActionType("approve");
                          }}
                          className={rowPositiveButton}
                        >
                          <CheckCircle className="h-3.5 w-3.5" /> Restore
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <ReasonDialog
        open={!!selectedAppeal && !!actionType}
        onOpenChange={(open) => !open && close()}
        title={actionType === "approve" ? "Restore organisation" : "Reject appeal"}
        description={
          actionType === "approve"
            ? "They regain full access straight away."
            : "They stay suspended. Your note is sent to them."
        }
        summary={
          selectedAppeal && (
            <>
              <p className="text-[13px] font-medium text-black dark:text-white">{selectedAppeal.organizations?.org_name}</p>
              <p className="mt-0.5 line-clamp-3 text-[12px] text-black/50 dark:text-white/45">{selectedAppeal.appeal_reason}</p>
            </>
          )
        }
        label="Note"
        placeholder={actionType === "approve" ? "Anything they should know (optional)" : "Explain why the appeal is rejected"}
        optional={actionType === "approve"}
        confirmLabel={actionType === "approve" ? "Restore" : "Reject appeal"}
        destructive={actionType === "reject"}
        loading={processing}
        onConfirm={handleAction}
      />
    </AdminPage>
  );
}
