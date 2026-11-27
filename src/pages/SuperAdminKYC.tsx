import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Edit3, ExternalLink, FileCheck, FileText, Loader2, RefreshCw, SearchX, ShieldCheck, Unlock, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { DetailList } from "@/components/AdminDialogs";
import {
  AdminPage,
  EmptyState,
  Initials,
  Panel,
  SearchField,
  StatTile,
  StatusPill,
  formatDate,
  headerIconButton,
  listDivider,
  rowPositiveButton,
  rowPrimaryButton,
  rowSecondaryButton,
  titleCase,
} from "@/components/pageKit";
import {
  primaryActionClass,
  secondaryActionClass,
  sheetDescriptionClass,
  sheetFieldClass,
  sheetLabelClass,
  sheetTitleClass,
} from "@/components/payments/paymentKit";
import { APPLE_FONT } from "@/lib/appleLayout";
import { cn } from "@/lib/utils";

interface KYCSubmission {
  id: string;
  org_name: string;
  email: string;
  business_name: string | null;
  business_type: string | null;
  business_nature: string | null;
  staff_count: string | null;
  monthly_revenue: string | null;
  is_registered: boolean;
  registration_document_url: string | null;
  kyc_verified: boolean;
  kyc_submitted_at: string | null;
}

interface KYCEditRequest {
  id: string;
  org_id: string;
  org_name: string;
  reason: string;
  status: string;
  created_at: string;
}

type View = "pending" | "verified" | "edits";

// kyc_edit_requests isn't in the generated Supabase types yet
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const editRequestsTable = () => (supabase as any).from("kyc_edit_requests");

const pretty = (value: string | null | undefined) => (value ? titleCase(value.replace(/_/g, " ")) : "Not provided");

export default function SuperAdminKYC() {
  const { hasPanelAccess, loading: authLoading } = useSuperadmin();
  const [submissions, setSubmissions] = useState<KYCSubmission[]>([]);
  const [editRequests, setEditRequests] = useState<KYCEditRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [view, setView] = useState<View>("pending");

  const [selected, setSelected] = useState<KYCSubmission | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [processing, setProcessing] = useState<"approve" | "deny" | null>(null);
  const [processingRequest, setProcessingRequest] = useState<string | null>(null);
  const [sendEmail, setSendEmail] = useState(true);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");

  const fetchSubmissions = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("organizations")
        .select(
          "id, org_name, email, business_name, business_type, business_nature, staff_count, monthly_revenue, is_registered, registration_document_url, kyc_verified, kyc_submitted_at",
        )
        .not("kyc_submitted_at", "is", null)
        .order("kyc_submitted_at", { ascending: false });
      if (error) throw error;
      setSubmissions((data as KYCSubmission[]) || []);
    } catch (error) {
      console.error("Error fetching KYC submissions:", error);
      toast.error("Failed to fetch KYC submissions");
    }
  }, []);

  const fetchEditRequests = useCallback(async () => {
    try {
      const { data, error } = await editRequestsTable()
        .select("id, org_id, reason, status, created_at, organizations ( org_name )")
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setEditRequests(
        ((data as (Omit<KYCEditRequest, "org_name"> & { organizations?: { org_name?: string } })[]) || []).map((req) => ({
          id: req.id,
          org_id: req.org_id,
          org_name: req.organizations?.org_name || "Unknown organisation",
          reason: req.reason,
          status: req.status,
          created_at: req.created_at,
        })),
      );
    } catch (error) {
      console.error("Error fetching KYC edit requests:", error);
      toast.error("Failed to fetch edit requests");
    }
  }, []);

  const refreshAll = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      await Promise.all([fetchSubmissions(), fetchEditRequests()]);
      setLoading(false);
      setRefreshing(false);
    },
    [fetchSubmissions, fetchEditRequests],
  );

  useEffect(() => {
    if (hasPanelAccess) refreshAll();
  }, [hasPanelAccess, refreshAll]);

  const openReview = (submission: KYCSubmission) => {
    setSelected(submission);
    setAdminNotes("");
    setSendEmail(!submission.kyc_verified);
    setEmailSubject(`KYC verification approved — ${submission.org_name}`);
    setEmailMessage(
      `Hello ${submission.org_name},\n\nWe are pleased to inform you that your KYC verification at Recurra has been approved! You now have full access to all platform features.\n\nThank you for your cooperation.`,
    );
  };

  const logAction = async (action: string, orgId: string, details: Record<string, unknown>) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    await supabase.from("audit_logs").insert({ actor_id: user?.id, action, entity_type: "organization", entity_id: orgId, details } as never);
  };

  const handleApprove = async () => {
    if (!selected) return;
    setProcessing("approve");
    try {
      const { error } = await supabase.from("organizations").update({ kyc_verified: true }).eq("id", selected.id);
      if (error) throw error;

      // Shows the approval modal on their dashboard
      const { error: notifError } = await supabase.from("notifications").insert({
        org_id: selected.id,
        title: "KYC Verification Approved",
        message: "Your KYC documents have been reviewed and approved. Welcome to Recurra!",
        type: "kyc_approval",
      });
      if (notifError) {
        console.error("Notification creation error:", notifError);
        toast.warning("Approved, but the dashboard notification wasn't created");
      }

      if (sendEmail) {
        const { error: emailError } = await supabase.functions.invoke("superadmin", {
          body: { action: "send_email", org_id: selected.id, subject: emailSubject, message: emailMessage },
        });
        if (emailError) {
          console.error("Email error:", emailError);
          toast.warning("Approved, but the email didn't send");
        }
      }

      await logAction("kyc_approved", selected.id, { admin_notes: adminNotes, email_sent: sendEmail });
      toast.success(`${selected.org_name} is verified`);
      setSelected(null);
      fetchSubmissions();
    } catch (error) {
      console.error("Error approving KYC:", error);
      toast.error("Failed to approve KYC");
    } finally {
      setProcessing(null);
    }
  };

  const handleDeny = async () => {
    if (!selected) return;
    setProcessing("deny");
    try {
      // Clearing the submission date lets them submit again
      const { error } = await supabase.from("organizations").update({ kyc_verified: false, kyc_submitted_at: null }).eq("id", selected.id);
      if (error) throw error;

      await logAction("kyc_denied", selected.id, { admin_notes: adminNotes });
      toast.success(`Sent back to ${selected.org_name} to resubmit`);
      setSelected(null);
      fetchSubmissions();
    } catch (error) {
      console.error("Error denying KYC:", error);
      toast.error("Failed to deny KYC");
    } finally {
      setProcessing(null);
    }
  };

  const handleEditRequest = async (request: KYCEditRequest, status: "approved" | "rejected") => {
    setProcessingRequest(request.id);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error: requestError } = await editRequestsTable()
        .update({ status, processed_by: user?.id, processed_at: new Date().toISOString() })
        .eq("id", request.id);
      if (requestError) throw requestError;

      if (status === "approved") {
        const { error: orgError } = await supabase.from("organizations").update({ kyc_verified: false }).eq("id", request.org_id);
        if (orgError) throw orgError;

        await supabase.from("notifications").insert({
          org_id: request.org_id,
          title: "KYC Edit Request Approved",
          message: "Your request to edit your KYC information has been approved. Your profile is now unlocked for updates.",
          type: "system",
        });
        toast.success(`${request.org_name} can now edit their KYC`);
      } else {
        toast.info("Edit request rejected");
      }
      refreshAll();
    } catch (error) {
      console.error("Error processing edit request:", error);
      toast.error("Failed to process request");
    } finally {
      setProcessingRequest(null);
    }
  };

  const pending = useMemo(() => submissions.filter((s) => !s.kyc_verified), [submissions]);
  const verified = useMemo(() => submissions.filter((s) => s.kyc_verified), [submissions]);

  const list = useMemo(() => {
    const source = view === "verified" ? verified : pending;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return source;
    return source.filter((s) => `${s.org_name} ${s.email} ${s.business_name ?? ""}`.toLowerCase().includes(q));
  }, [view, pending, verified, searchQuery]);

  if (authLoading || loading) return <PremiumLoader fullScreen message="Loading KYC data..." variant="list" />;
  if (!hasPanelAccess) return null;

  const busy = !!processing;

  return (
    <AdminPage
      title="KYC"
      description="Check each organisation's business details before they get full access."
      actions={
        <button onClick={() => refreshAll(true)} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
        </button>
      }
    >
      <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile icon={FileCheck} tone={pending.length ? "warning" : "neutral"} label="To review" value={pending.length} detail="Submitted, not yet verified" onClick={() => setView("pending")} />
        <StatTile icon={ShieldCheck} tone="positive" label="Verified" value={verified.length} detail={`of ${submissions.length} submissions`} onClick={() => setView("verified")} />
        <StatTile
          icon={Edit3}
          tone={editRequests.length ? "info" : "neutral"}
          label="Edit requests"
          value={editRequests.length}
          detail="Want to change verified details"
          onClick={() => setView("edits")}
          className="col-span-2 lg:col-span-1"
        />
      </section>

      <div className="-mx-1 overflow-x-auto px-1 scrollbar-hide">
        <SegmentedControl<View>
          label="KYC queue"
          value={view}
          onChange={setView}
          options={[
            { value: "pending", label: `To review ${pending.length}` },
            { value: "verified", label: `Verified ${verified.length}` },
            { value: "edits", label: `Edit requests ${editRequests.length}` },
          ]}
          className="[&_button]:px-4 [&_button]:py-1.5 [&_button]:text-[12px]"
        />
      </div>

      {view === "edits" ? (
        <Panel>
          {editRequests.length === 0 ? (
            <EmptyState icon={CheckCircle2} tone="positive" title="No edit requests" description="When a verified organisation asks to change its details, it appears here." />
          ) : (
            <ul className={cn("stagger-rows", listDivider)}>
              {editRequests.map((request) => (
                <li key={request.id} className="px-4 py-4 sm:px-5">
                  <div className="flex items-start gap-3">
                    <Initials name={request.org_name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-black dark:text-white">{request.org_name}</p>
                      <p className="text-[12px] text-black/45 dark:text-white/40">Asked {formatDate(request.created_at)}</p>
                      <p className="mt-2 rounded-[12px] bg-black/[0.03] px-3.5 py-2.5 text-[13px] leading-relaxed text-black/75 dark:bg-white/[0.05] dark:text-white/70">
                        {request.reason}
                      </p>
                      <div className="mt-3 flex justify-end gap-2">
                        <button onClick={() => handleEditRequest(request, "rejected")} disabled={processingRequest === request.id} className={rowSecondaryButton}>
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                        <button onClick={() => handleEditRequest(request, "approved")} disabled={processingRequest === request.id} className={rowPositiveButton}>
                          {processingRequest === request.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unlock className="h-3.5 w-3.5" />}
                          Unlock for editing
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : (
        <Panel>
          <div className="border-b border-black/[0.05] px-4 py-3 sm:px-5 dark:border-white/[0.06]">
            <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Organisation, business or email" className="sm:max-w-sm" />
          </div>
          {list.length === 0 ? (
            searchQuery ? (
              <EmptyState icon={SearchX} title="No matches" description="No submission fits this search." />
            ) : view === "pending" ? (
              <EmptyState icon={CheckCircle2} tone="positive" title="All caught up" description="New KYC submissions will appear here." />
            ) : (
              <EmptyState icon={ShieldCheck} title="No verified organisations yet" />
            )
          ) : (
            <ul key={view} className={cn("stagger-rows", listDivider)}>
              {list.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => openReview(s)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-black/[0.018] sm:px-5 dark:hover:bg-white/[0.025]"
                  >
                    <Initials name={s.org_name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-black dark:text-white">{s.org_name}</p>
                      <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                        {[s.business_name, s.business_type && pretty(s.business_type), s.kyc_submitted_at && `submitted ${formatDate(s.kyc_submitted_at)}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                      {s.registration_document_url ? (
                        <StatusPill tone="neutral">
                          <FileText className="h-3 w-3" /> Document
                        </StatusPill>
                      ) : (
                        <StatusPill tone="neutral">No document</StatusPill>
                      )}
                    </div>
                    {s.kyc_verified ? (
                      <StatusPill tone="positive">Verified</StatusPill>
                    ) : (
                      <span className={cn(rowPrimaryButton, "pointer-events-none")}>Review</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      <Dialog open={!!selected} onOpenChange={(open) => !open && !busy && setSelected(null)}>
        <DialogContent sheetOnMobile className="sm:max-w-[520px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
          {selected && (
            <>
              <div className="flex items-center gap-3 pr-10">
                <Initials name={selected.org_name} className="h-11 w-11 text-[14px]" />
                <div className="min-w-0">
                  <DialogTitle className={cn(sheetTitleClass, "truncate pr-0")}>{selected.org_name}</DialogTitle>
                  <DialogDescription className={cn(sheetDescriptionClass, "mt-0 truncate pr-0")}>{selected.email}</DialogDescription>
                </div>
              </div>

              <div className="mt-4">
                <StatusPill tone={selected.kyc_verified ? "positive" : "warning"}>
                  {selected.kyc_verified ? "Verified" : `Submitted ${formatDate(selected.kyc_submitted_at)}`}
                </StatusPill>
              </div>

              <div className="mt-3 rounded-[14px] bg-black/[0.025] px-4 dark:bg-white/[0.04]">
                <DetailList
                  rows={[
                    { label: "Business name", value: selected.business_name || "Not provided" },
                    { label: "Type", value: pretty(selected.business_type) },
                    { label: "Staff", value: selected.staff_count || "Not provided" },
                    { label: "Monthly revenue", value: selected.monthly_revenue || "Not provided" },
                    { label: "Registered business", value: selected.is_registered ? "Yes" : "No" },
                  ]}
                />
              </div>

              {selected.business_nature && (
                <div className="mt-3">
                  <p className={sheetLabelClass}>What they do</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-black/75 dark:text-white/70">{selected.business_nature}</p>
                </div>
              )}

              {selected.registration_document_url ? (
                <a
                  href={selected.registration_document_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 flex items-center gap-3 rounded-[14px] border border-black/[0.06] px-4 py-3 transition-colors hover:bg-black/[0.02] dark:border-white/10 dark:hover:bg-white/[0.04]"
                >
                  <FileText className="h-5 w-5 shrink-0 text-accent" />
                  <span className="flex-1 text-[14px] font-medium text-black dark:text-white">Registration document</span>
                  <ExternalLink className="h-4 w-4 text-black/30 dark:text-white/30" />
                </a>
              ) : (
                <p className="mt-3 text-[12px] text-black/40 dark:text-white/35">No registration document uploaded.</p>
              )}

              <div className="mt-5 space-y-1.5">
                <label htmlFor="kyc-notes" className={sheetLabelClass}>
                  Internal note <span className="text-black/30 dark:text-white/30">(optional)</span>
                </label>
                <textarea
                  id="kyc-notes"
                  rows={2}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Saved to the audit log"
                  className={cn(sheetFieldClass, "h-auto min-h-[72px] resize-none py-3 leading-relaxed")}
                />
              </div>

              <div className="mt-4 rounded-[14px] border border-black/[0.06] dark:border-white/10">
                <label htmlFor="kyc-send-email" className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="block text-[14px] font-medium text-black dark:text-white">Email them when approved</span>
                    <span className="block text-[12px] text-black/45 dark:text-white/40">Sent to {selected.email}</span>
                  </span>
                  <Switch id="kyc-send-email" checked={sendEmail} onCheckedChange={setSendEmail} />
                </label>
                {sendEmail && (
                  <div className="animate-rise-in space-y-3 border-t border-black/[0.06] px-4 py-3 dark:border-white/10">
                    <div className="space-y-1.5">
                      <label htmlFor="kyc-email-subject" className={sheetLabelClass}>
                        Subject
                      </label>
                      <input id="kyc-email-subject" value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} className={sheetFieldClass} />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="kyc-email-message" className={sheetLabelClass}>
                        Message
                      </label>
                      <textarea
                        id="kyc-email-message"
                        rows={5}
                        value={emailMessage}
                        onChange={(e) => setEmailMessage(e.target.value)}
                        className={cn(sheetFieldClass, "h-auto min-h-[120px] resize-none py-3 leading-relaxed")}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  onClick={handleDeny}
                  disabled={busy}
                  className={cn(secondaryActionClass, "h-12 text-red-600 sm:flex-1 dark:text-red-400")}
                  title="They'll be asked to submit again"
                >
                  {processing === "deny" ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                  Send back
                </button>
                <button onClick={handleApprove} disabled={busy || (sendEmail && (!emailSubject.trim() || !emailMessage.trim()))} className={cn(primaryActionClass, "sm:flex-1")}>
                  {processing === "approve" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {selected.kyc_verified ? "Approve again" : "Approve"}
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}
