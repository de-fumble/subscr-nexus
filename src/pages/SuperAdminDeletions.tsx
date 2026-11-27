import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2, ShieldAlert, Trash2, XCircle } from "lucide-react";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { ConfirmDialog } from "@/components/AdminDialogs";
import {
  AdminPage,
  EmptyState,
  Initials,
  Panel,
  StatusPill,
  formatDate,
  listDivider,
  rowDestructiveButton,
  rowSecondaryButton,
  titleCase,
  toneForStatus,
} from "@/components/pageKit";
import { cn } from "@/lib/utils";

type Status = "pending" | "approved" | "rejected" | "all";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Deleted" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
] as const;

export default function SuperAdminDeletions() {
  const { hasPanelAccess, loading: authLoading, invokeSuperadmin } = useSuperadmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [deletions, setDeletions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedDeletion, setSelectedDeletion] = useState<any>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Status>("pending");

  useEffect(() => {
    if (hasPanelAccess) fetchDeletions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPanelAccess, activeTab]);

  const fetchDeletions = async () => {
    setLoading(true);
    try {
      const status = activeTab === "all" ? undefined : activeTab;
      const data = await invokeSuperadmin("get_deletion_requests", { status });
      setDeletions(data.deletion_requests);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to fetch deletion requests");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedDeletion) return;
    setBusyId(selectedDeletion.id);
    try {
      await invokeSuperadmin("approve_deletion", { request_id: selectedDeletion.id });
      toast.success("Organisation deleted");
      setConfirmDialogOpen(false);
      setSelectedDeletion(null);
      fetchDeletions();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to approve deletion");
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (deletionId: string) => {
    setBusyId(deletionId);
    try {
      await invokeSuperadmin("reject_deletion", { request_id: deletionId });
      toast.success("Deletion request rejected");
      fetchDeletions();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to reject deletion");
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading) return <PremiumLoader fullScreen message="Authenticating..." variant="list" />;
  if (!hasPanelAccess) return null;

  const orgName = selectedDeletion?.organizations?.org_name || "this organisation";

  return (
    <AdminPage title="Deletions" description="Organisations that have asked to close their account. Approving deletes everything and can't be undone.">
      <div className="-mx-4 overflow-x-auto px-4 scrollbar-hide sm:mx-0 sm:px-0">
        <SegmentedControl<Status> label="Status" value={activeTab} onChange={setActiveTab} options={STATUS_OPTIONS} className="[&_button]:px-3.5 [&_button]:py-1.5 [&_button]:text-[12px]" />
      </div>

      <Panel>
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-black/30 dark:text-white/30" />
          </div>
        ) : deletions.length === 0 ? (
          <EmptyState
            icon={activeTab === "pending" ? CheckCircle2 : ShieldAlert}
            tone={activeTab === "pending" ? "positive" : "neutral"}
            title={activeTab === "pending" ? "No pending requests" : "Nothing here"}
            description={activeTab === "pending" ? "Deletion requests from organisations will wait here for review." : "No deletion requests with this status."}
          />
        ) : (
          <ul key={activeTab} className={cn("stagger-rows", listDivider)}>
            {deletions.map((deletion) => {
              const org = deletion.organizations;
              const busy = busyId === deletion.id;
              return (
                <li key={deletion.id} className="flex flex-col gap-3 px-4 py-4 sm:px-5 md:flex-row md:items-center md:gap-5">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <Initials name={org?.org_name || "Deleted"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-black dark:text-white">{org?.org_name || "Deleted organisation"}</p>
                      <p className="truncate text-[12px] text-black/45 dark:text-white/40">{org?.email || "—"}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-black/50 dark:text-white/45">
                        <StatusPill tone={deletion.status === "approved" ? "neutral" : toneForStatus(deletion.status)}>
                          {deletion.status === "approved" ? "Deleted" : titleCase(deletion.status)}
                        </StatusPill>
                        <span className="tabular-nums">Requested {formatDate(deletion.requested_at)}</span>
                        {deletion.processed_at && <span className="tabular-nums">Processed {formatDate(deletion.processed_at)}</span>}
                      </div>
                      {deletion.reason && <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-black/65 dark:text-white/60">“{deletion.reason}”</p>}
                    </div>
                  </div>

                  {deletion.status === "pending" && (
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => handleReject(deletion.id)} disabled={busy} className={rowSecondaryButton}>
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />} Keep account
                      </button>
                      <button
                        onClick={() => {
                          setSelectedDeletion(deletion);
                          setConfirmDialogOpen(true);
                        }}
                        disabled={busy}
                        className={rowDestructiveButton}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <ConfirmDialog
        open={confirmDialogOpen}
        onOpenChange={setConfirmDialogOpen}
        title={`Delete ${orgName}?`}
        description="This permanently removes the organisation with its plans, subscribers and transactions. It can't be undone."
        confirmText={selectedDeletion?.organizations?.org_name}
        confirmLabel="Delete permanently"
        destructive
        loading={!!selectedDeletion && busyId === selectedDeletion.id}
        onConfirm={handleApprove}
      />
    </AdminPage>
  );
}
