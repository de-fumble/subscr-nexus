import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, Edit3, RefreshCw, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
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
  formatDateTime,
  headerIconButton,
  listDivider,
  rowPositiveButton,
  rowSecondaryButton,
  titleCase,
  toneForStatus,
} from "@/components/pageKit";
import { cn } from "@/lib/utils";

interface NameChangeRequest {
  id: string;
  org_id: string;
  current_name: string;
  requested_name: string;
  reason: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
  organizations: {
    org_name: string;
    email: string;
  };
}

type View = "pending" | "decided";

export default function SuperAdminNameChanges() {
  const { hasPanelAccess, loading: authLoading } = useSuperadmin();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [requests, setRequests] = useState<NameChangeRequest[]>([]);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [decision, setDecision] = useState<{ request: NameChangeRequest; approve: boolean } | null>(null);
  const [view, setView] = useState<View>("pending");

  useEffect(() => {
    if (hasPanelAccess) fetchRequests();
  }, [hasPanelAccess]);

  const fetchRequests = async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const { data, error } = await supabase
        .from("name_change_requests")
        .select(`*, organizations ( org_name, email )`)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setRequests((data as unknown as NameChangeRequest[]) || []);
    } catch (error) {
      console.error("Error fetching name change requests:", error);
      toast.error("Failed to load requests");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleProcess = async (request: NameChangeRequest, approve: boolean, notes: string) => {
    setProcessingId(request.id);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error: requestError } = await supabase
        .from("name_change_requests")
        .update({
          status: approve ? "approved" : "rejected",
          processed_at: new Date().toISOString(),
          processed_by: user.id,
          admin_notes: notes || null,
        })
        .eq("id", request.id);
      if (requestError) throw requestError;

      if (approve) {
        const { error: orgError } = await supabase.from("organizations").update({ org_name: request.requested_name }).eq("id", request.org_id);
        if (orgError) throw orgError;
      }

      toast.success(approve ? "Name change approved" : "Name change rejected");
      setDecision(null);
      fetchRequests();
    } catch (error) {
      console.error("Error processing request:", error);
      toast.error("Failed to process request");
    } finally {
      setProcessingId(null);
    }
  };

  if (authLoading || loading) return <PremiumLoader message="Loading..." variant="list" />;

  const pending = requests.filter((r) => r.status === "pending");
  const decided = requests.filter((r) => r.status !== "pending");
  const list = view === "pending" ? pending : decided;

  return (
    <AdminPage
      title="Name Changes"
      description="Organisations asking to change the name customers see on checkout and receipts."
      actions={
        <button onClick={() => fetchRequests(true)} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
        </button>
      }
    >
      <SegmentedControl<View>
        label="Requests"
        value={view}
        onChange={setView}
        options={[
          { value: "pending", label: `Pending ${pending.length}` },
          { value: "decided", label: `Decided ${decided.length}` },
        ]}
        className="[&_button]:px-4 [&_button]:py-1.5 [&_button]:text-[12px]"
      />

      <Panel>
        {list.length === 0 ? (
          <EmptyState
            icon={view === "pending" ? CheckCircle2 : Edit3}
            tone={view === "pending" ? "positive" : "neutral"}
            title={view === "pending" ? "No requests to review" : "No decisions yet"}
            description={view === "pending" ? "Rename requests from organisations will appear here." : "Approved and rejected requests are kept here."}
          />
        ) : (
          <ul key={view} className={cn("stagger-rows", listDivider)}>
            {list.map((request) => (
              <li key={request.id} className="px-4 py-4 sm:px-5">
                <div className="flex items-start gap-3">
                  <Initials name={request.organizations?.org_name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                          {request.organizations?.email} · {formatDateTime(request.created_at)}
                        </p>
                      </div>
                      {request.status !== "pending" && <StatusPill tone={toneForStatus(request.status)}>{titleCase(request.status)}</StatusPill>}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-[15px] font-medium text-black/45 line-through decoration-black/20 dark:text-white/40 dark:decoration-white/20">{request.current_name}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-black/30 dark:text-white/30" />
                      <span className="text-[15px] font-semibold text-black dark:text-white">{request.requested_name}</span>
                    </div>

                    {request.reason && <p className="mt-2 text-[13px] leading-relaxed text-black/60 dark:text-white/55">“{request.reason}”</p>}
                    {request.admin_notes && request.status !== "pending" && (
                      <p className="mt-2 text-[12px] text-black/50 dark:text-white/45">
                        <span className="font-medium text-black/65 dark:text-white/60">Your note:</span> {request.admin_notes}
                      </p>
                    )}

                    {request.status === "pending" && (
                      <div className="mt-3 flex justify-end gap-2">
                        <button onClick={() => setDecision({ request, approve: false })} disabled={processingId === request.id} className={rowSecondaryButton}>
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                        <button onClick={() => setDecision({ request, approve: true })} disabled={processingId === request.id} className={rowPositiveButton}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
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
        open={!!decision}
        onOpenChange={(open) => !open && setDecision(null)}
        title={decision?.approve ? "Approve new name" : "Reject name change"}
        description={
          decision?.approve
            ? "The organisation's name updates everywhere straight away."
            : "The organisation keeps its current name."
        }
        summary={
          decision && (
            <p className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="text-black/50 dark:text-white/45">{decision.request.current_name}</span>
              <ArrowRight className="h-3.5 w-3.5 text-black/30" />
              <span className="font-semibold text-black dark:text-white">{decision.request.requested_name}</span>
            </p>
          )
        }
        label="Note"
        placeholder="Add a note for the organisation"
        optional
        confirmLabel={decision?.approve ? "Approve" : "Reject"}
        destructive={decision ? !decision.approve : false}
        loading={!!decision && processingId === decision.request.id}
        onConfirm={(notes) => decision && handleProcess(decision.request, decision.approve, notes)}
      />
    </AdminPage>
  );
}
