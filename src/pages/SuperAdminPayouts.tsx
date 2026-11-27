import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Banknote, CheckCircle, CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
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
  naira,
  rowPositiveButton,
  rowPrimaryButton,
  rowSecondaryButton,
  titleCase,
  toneForStatus,
} from "@/components/pageKit";
import { cn } from "@/lib/utils";

type Status = "pending" | "approved" | "completed" | "rejected" | "all";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "completed", label: "Completed" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
] as const;

const EMPTY: Record<Status, { title: string; description: string }> = {
  pending: { title: "No pending payouts", description: "New payout requests from organisations land here for review." },
  approved: { title: "Nothing awaiting transfer", description: "Approved payouts wait here until they're marked as paid." },
  completed: { title: "No completed payouts", description: "Payouts appear here once the money has been sent." },
  rejected: { title: "No rejected payouts", description: "Declined requests are kept here for reference." },
  all: { title: "No payout requests", description: "Requests from organisations will appear here." },
};

export default function SuperAdminPayouts() {
  const { hasPanelAccess, loading: authLoading, invokeSuperadmin } = useSuperadmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [payouts, setPayouts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedPayout, setSelectedPayout] = useState<any>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Status>("pending");

  useEffect(() => {
    if (hasPanelAccess) fetchPayouts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPanelAccess, activeTab]);

  const fetchPayouts = async () => {
    setLoading(true);
    try {
      const status = activeTab === "all" ? undefined : activeTab;
      const data = await invokeSuperadmin("get_payout_requests", { status });
      setPayouts(data.payout_requests);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Failed to fetch payouts");
    } finally {
      setLoading(false);
    }
  };

  const run = async (id: string, action: string, params: Record<string, unknown>, success: string) => {
    setBusyId(id);
    try {
      await invokeSuperadmin(action, { request_id: id, ...params });
      toast.success(success);
      fetchPayouts();
      return true;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message || "Something went wrong");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (reason: string) => {
    if (!selectedPayout) return;
    const ok = await run(selectedPayout.id, "reject_payout", { reason }, "Payout rejected");
    if (ok) {
      setRejectDialogOpen(false);
      setSelectedPayout(null);
    }
  };

  if (authLoading) return <PremiumLoader fullScreen message="Authenticating..." variant="list" />;
  if (!hasPanelAccess) return null;

  const total = payouts.reduce((sum, p) => sum + (p.amount || 0), 0);

  return (
    <AdminPage title="Payouts" description="Review what organisations have asked to withdraw, then mark it paid once sent.">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-4 overflow-x-auto px-4 scrollbar-hide sm:mx-0 sm:px-0">
          <SegmentedControl<Status> label="Status" value={activeTab} onChange={setActiveTab} options={STATUS_OPTIONS} className="[&_button]:px-3.5 [&_button]:py-1.5 [&_button]:text-[12px]" />
        </div>
        {!loading && payouts.length > 0 && (
          <p className="px-1 text-[13px] text-black/50 tabular-nums dark:text-white/45">
            {payouts.length} request{payouts.length === 1 ? "" : "s"} · <span className="font-semibold text-black dark:text-white">{naira(total)}</span>
          </p>
        )}
      </div>

      <Panel>
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-black/30 dark:text-white/30" />
          </div>
        ) : payouts.length === 0 ? (
          <EmptyState icon={activeTab === "pending" ? CheckCircle2 : Banknote} tone={activeTab === "pending" ? "positive" : "neutral"} {...EMPTY[activeTab]} />
        ) : (
          <ul key={activeTab} className={cn("stagger-rows", listDivider)}>
            {payouts.map((payout) => {
              const org = payout.organizations;
              const busy = busyId === payout.id;
              return (
                <li key={payout.id} className="flex flex-col gap-3 px-4 py-4 sm:px-5 md:flex-row md:items-center md:gap-5">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <Initials name={org?.org_name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-black dark:text-white">{org?.org_name || "Unknown organisation"}</p>
                          <p className="truncate text-[12px] text-black/45 dark:text-white/40">{org?.email}</p>
                        </div>
                        <p className="shrink-0 text-[17px] font-semibold tracking-[-0.02em] text-black tabular-nums md:hidden dark:text-white">{naira(payout.amount)}</p>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-black/50 dark:text-white/45">
                        <StatusPill tone={payout.status === "approved" ? "info" : toneForStatus(payout.status)}>{titleCase(payout.status)}</StatusPill>
                        <span className="tabular-nums">Requested {formatDate(payout.requested_at)}</span>
                        {payout.processed_at && <span className="tabular-nums">Processed {formatDate(payout.processed_at)}</span>}
                      </div>

                      {org?.bank_name ? (
                        <p className="mt-2 text-[12px] text-black/60 dark:text-white/55">
                          <span className="font-medium text-black/75 dark:text-white/75">{org.bank_name}</span>
                          <span className="font-mono tabular-nums"> · {org.account_number}</span>
                          {org.account_name && <span> · {org.account_name}</span>}
                        </p>
                      ) : (
                        <p className="mt-2 text-[12px] text-amber-700 dark:text-amber-400">No bank details on file</p>
                      )}
                      {payout.notes && <p className="mt-1.5 line-clamp-2 text-[12px] italic text-black/45 dark:text-white/40">“{payout.notes}”</p>}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 md:w-auto">
                    <p className="hidden min-w-[110px] text-right text-[17px] font-semibold tracking-[-0.02em] text-black tabular-nums md:block dark:text-white">
                      {naira(payout.amount)}
                    </p>
                    {payout.status === "pending" && (
                      <>
                        <button
                          onClick={() => {
                            setSelectedPayout(payout);
                            setRejectDialogOpen(true);
                          }}
                          disabled={busy}
                          className={rowSecondaryButton}
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                        <button onClick={() => run(payout.id, "approve_payout", {}, "Payout approved")} disabled={busy} className={rowPositiveButton}>
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />} Approve
                        </button>
                      </>
                    )}
                    {payout.status === "approved" && (
                      <button onClick={() => run(payout.id, "complete_payout", {}, "Payout marked as paid")} disabled={busy} className={rowPrimaryButton}>
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Clock className="h-3.5 w-3.5" />} Mark paid
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <ReasonDialog
        open={rejectDialogOpen}
        onOpenChange={setRejectDialogOpen}
        title="Reject payout"
        description="The organisation will see your reason and can submit a new request."
        summary={
          selectedPayout && (
            <div className="flex items-center justify-between gap-3">
              <span className="truncate text-[13px] font-medium text-black dark:text-white">{selectedPayout.organizations?.org_name}</span>
              <span className="text-[15px] font-semibold text-black tabular-nums dark:text-white">{naira(selectedPayout.amount)}</span>
            </div>
          )
        }
        confirmLabel="Reject payout"
        destructive
        loading={!!selectedPayout && busyId === selectedPayout.id}
        onConfirm={handleReject}
      />
    </AdminPage>
  );
}
