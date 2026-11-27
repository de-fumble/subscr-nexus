import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Building2, CheckCircle2, Key, KeyRound, Loader2, RefreshCw, SearchX, ShieldCheck, Sparkles } from "lucide-react";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AdminPage,
  EmptyState,
  Initials,
  Pager,
  Panel,
  SearchField,
  StatTile,
  StatusPill,
  formatDate,
  headerIconButton,
  listDivider,
  rowPositiveButton,
  rowSecondaryButton,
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

interface Organization {
  id: string;
  org_name: string;
  email: string;
  created_at: string;
  paystack_connected: boolean;
  recurra_handling_request?: boolean;
  recurra_keys_managed?: boolean | null;
  paystack_key_last4?: string | null;
  paystack_keys_updated_at?: string | null;
  uses_platform_key?: boolean | null;
}

/** Own keys, or the platform key an admin assigned */
const isReady = (o: Organization) => !!o.paystack_connected || !!o.uses_platform_key;
const isWaiting = (o: Organization) => !!o.recurra_handling_request && !isReady(o);

type Filter = "all" | "requested" | "missing" | "connected";
const PAGE_SIZE = 25;

export default function SuperAdminApiKeys() {
  const navigate = useNavigate();
  const { hasPanelAccess, loading: authLoading, invokeSuperadmin } = useSuperadmin();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);

  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
  const [publicKey, setPublicKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"assign" | "revoke" | null>(null);

  const fetchOrganizations = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const data = await invokeSuperadmin("get_all_organizations");
        setOrganizations(data.organizations || []);
      } catch (error: unknown) {
        console.error("Error fetching organizations:", error);
        toast.error(error instanceof Error ? error.message : "Failed to fetch organizations");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [invokeSuperadmin],
  );

  useEffect(() => {
    if (hasPanelAccess) fetchOrganizations();
  }, [hasPanelAccess, fetchOrganizations]);

  // Keys are write-only: the form always starts empty, existing keys are never loaded
  const openKeys = (org: Organization) => {
    setSelectedOrg(org);
    setPublicKey("");
    setSecretKey("");
    setConfirmAction(null);
  };

  const closeKeys = () => {
    setSelectedOrg(null);
    setPublicKey("");
    setSecretKey("");
  };

  const handleUpdateKeys = async () => {
    if (!selectedOrg || !publicKey || !secretKey) return;
    setActionLoading(true);
    try {
      const result = await invokeSuperadmin("update_api_keys", { org_id: selectedOrg.id, public_key: publicKey.trim(), secret_key: secretKey.trim() });
      toast.success(`Keys saved for ${selectedOrg.org_name} · ending ${result.key_last4}`);
      closeKeys();
      fetchOrganizations();
    } catch (error: unknown) {
      setSecretKey("");
      toast.error(error instanceof Error ? error.message : "Failed to update API keys");
    } finally {
      setActionLoading(false);
    }
  };

  const handlePlatformKey = async (action: "assign" | "revoke") => {
    if (!selectedOrg) return;
    setActionLoading(true);
    try {
      const result = await invokeSuperadmin(action === "assign" ? "assign_platform_key" : "revoke_platform_key", { org_id: selectedOrg.id });
      toast.success(
        action === "assign"
          ? `${selectedOrg.org_name} can now take payments through Recurra's platform key`
          : result?.accepting_payments
            ? `Platform key revoked. ${selectedOrg.org_name} still has its own keys.`
            : `Access revoked. ${selectedOrg.org_name} can't take payments until it adds keys or is reassigned.`,
      );
      closeKeys();
      fetchOrganizations();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Couldn't change the platform key");
    } finally {
      setActionLoading(false);
    }
  };

  const counts = useMemo(
    () => ({
      requested: organizations.filter(isWaiting).length,
      missing: organizations.filter((o) => !isReady(o)).length,
      connected: organizations.filter(isReady).length,
    }),
    [organizations],
  );

  const visible = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return organizations
      .filter((org) => {
        if (filter === "requested" && !isWaiting(org)) return false;
        if (filter === "missing" && isReady(org)) return false;
        if (filter === "connected" && !isReady(org)) return false;
        return !q || org.org_name.toLowerCase().includes(q) || org.email.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        // Organisations waiting on Recurra to set up their keys come first
        const wa = isWaiting(a) ? 0 : 1;
        const wb = isWaiting(b) ? 0 : 1;
        return wa - wb;
      });
  }, [organizations, filter, searchQuery]);

  useEffect(() => setPage(1), [filter, searchQuery]);

  if (authLoading || loading) return <PremiumLoader fullScreen message="Loading API directory..." variant="list" />;
  if (!hasPanelAccess) return null;

  const rows = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminPage
      title="API Management"
      description="The Paystack keys each organisation processes payments with. Requests for Recurra to set them up come first."
      actions={
        <button onClick={() => fetchOrganizations(true)} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
        </button>
      }
    >
      <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile
          icon={Sparkles}
          tone={counts.requested ? "warning" : "neutral"}
          label="Waiting on Recurra"
          value={counts.requested}
          detail="Requested the platform key"
          onClick={() => setFilter("requested")}
        />
        <StatTile icon={KeyRound} tone={counts.missing ? "critical" : "neutral"} label="Payments locked" value={counts.missing} detail="No keys, no platform key" onClick={() => setFilter("missing")} />
        <StatTile
          icon={CheckCircle2}
          tone="positive"
          label="Accepting payments"
          value={counts.connected}
          detail={`of ${organizations.length} organisations`}
          onClick={() => setFilter("connected")}
          className="col-span-2 lg:col-span-1"
        />
      </section>

      <Panel>
        <div className="flex flex-col gap-2.5 border-b border-black/[0.05] px-4 py-3 sm:flex-row sm:items-center sm:px-5 dark:border-white/[0.06]">
          <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Name or email" className="sm:w-64" />
          <div className="-mx-1 overflow-x-auto px-1 scrollbar-hide sm:ml-auto">
            <SegmentedControl<Filter>
              label="Key status"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "requested", label: "Requested" },
                { value: "missing", label: "Locked" },
                { value: "connected", label: "Accepting" },
              ]}
            />
          </div>
        </div>

        {rows.length === 0 ? (
          searchQuery || filter !== "all" ? (
            <EmptyState icon={SearchX} title="No matches" description="No organisation fits this search or filter." />
          ) : (
            <EmptyState icon={Building2} title="No organisations yet" />
          )
        ) : (
          <>
            <ul className={listDivider}>
              {rows.map((org) => {
                const waiting = isWaiting(org);
                return (
                  <li key={org.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <button type="button" onClick={() => navigate(`/superadmin/organization/${org.id}`)} className="group flex min-w-0 flex-1 items-center gap-3 text-left">
                      <Initials name={org.org_name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium text-black transition-colors group-hover:text-[hsl(180_97%_32%)] dark:text-white">{org.org_name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <StatusPill tone={org.paystack_connected ? "positive" : org.uses_platform_key ? "accent" : "critical"}>
                            {org.paystack_connected ? `Own keys ··${org.paystack_key_last4 ?? ""}` : org.uses_platform_key ? "Platform key" : "Payments locked"}
                          </StatusPill>
                          {waiting && <StatusPill tone="warning" pulse>Requested platform key</StatusPill>}
                          <span className="hidden truncate text-[12px] text-black/45 sm:inline dark:text-white/40">{org.email}</span>
                        </div>
                      </div>
                    </button>
                    <button onClick={() => openKeys(org)} className={cn(waiting ? rowPositiveButton : rowSecondaryButton, "shrink-0")}>
                      <Key className="h-3.5 w-3.5" />
                      {waiting ? "Review" : "Manage"}
                    </button>
                  </li>
                );
              })}
            </ul>
            <Pager page={page} pageCount={Math.ceil(visible.length / PAGE_SIZE)} onPage={setPage} total={visible.length} pageSize={PAGE_SIZE} />
          </>
        )}
      </Panel>

      <Dialog open={!!selectedOrg} onOpenChange={(open) => !open && !actionLoading && closeKeys()}>
        <DialogContent sheetOnMobile className="sm:max-w-[440px] dark:bg-[#1c1c1e]" style={{ fontFamily: APPLE_FONT }}>
          <DialogTitle className={sheetTitleClass}>Gateway keys</DialogTitle>
          <DialogDescription className={sheetDescriptionClass}>
            {selectedOrg?.org_name} can create plans and take payments only with its own Paystack keys or Recurra's platform key. Saved keys are encrypted and can't be viewed again, only replaced.
          </DialogDescription>

          <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-black/[0.03] px-4 py-3 dark:bg-white/[0.05]">
            <ShieldCheck className={cn("h-5 w-5 shrink-0", selectedOrg?.paystack_connected ? "text-accent" : "text-black/30 dark:text-white/30")} />
            <div className="min-w-0 text-[13px]">
              <p className="font-medium text-black dark:text-white">
                {selectedOrg?.paystack_connected
                  ? `Own keys · secret ending ${selectedOrg.paystack_key_last4 ?? "····"}`
                  : selectedOrg?.uses_platform_key
                    ? "Recurra's platform key is assigned"
                    : selectedOrg?.recurra_handling_request
                      ? "Requested the platform key · payments locked"
                      : "No keys · payments locked"}
              </p>
              {selectedOrg?.paystack_keys_updated_at && (
                <p className="text-[12px] text-black/45 dark:text-white/40">Changed {formatDate(selectedOrg.paystack_keys_updated_at)}</p>
              )}
            </div>
          </div>
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleUpdateKeys();
            }}
          >
            <div className="space-y-1.5">
              <label htmlFor="api-public-key" className={sheetLabelClass}>
                {selectedOrg?.paystack_connected ? "New public key" : "Public key"}
              </label>
              <input
                id="api-public-key"
                placeholder="pk_live_…"
                value={publicKey}
                onChange={(e) => setPublicKey(e.target.value)}
                className={cn(sheetFieldClass, "font-mono")}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="api-secret-key" className={sheetLabelClass}>
                {selectedOrg?.paystack_connected ? "New secret key" : "Secret key"}
              </label>
              <input
                id="api-secret-key"
                type="password"
                placeholder="sk_live_…"
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value)}
                className={cn(sheetFieldClass, "font-mono")}
                autoComplete="new-password"
                spellCheck={false}
              />
            </div>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
              <button type="button" onClick={closeKeys} disabled={actionLoading} className={cn(secondaryActionClass, "h-12 sm:flex-1")}>
                Cancel
              </button>
              <button type="submit" disabled={actionLoading || !publicKey || !secretKey} className={cn(primaryActionClass, "sm:flex-1")}>
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Key className="h-4 w-4" />}
                Save keys
              </button>
            </div>
          </form>

          {selectedOrg && (
            <div className="mt-4 border-t border-black/[0.06] pt-4 dark:border-white/10">
              {confirmAction ? (
                <div className="space-y-3">
                  <p className="text-[13px] leading-relaxed text-black/65 dark:text-white/60">
                    {confirmAction === "assign"
                      ? `${selectedOrg.paystack_connected ? "Their own keys are deleted and " : ""}${selectedOrg.org_name}'s payments will go through Recurra's Paystack account.`
                      : selectedOrg.paystack_connected && !selectedOrg.recurra_keys_managed
                        ? `${selectedOrg.org_name} loses the platform key but keeps the keys it added itself.`
                        : `${selectedOrg.org_name} won't be able to create plans or payment links, and customers won't be able to pay, until it adds its own keys or you assign the platform key again.`}
                  </p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setConfirmAction(null)} disabled={actionLoading} className={cn(secondaryActionClass, "flex-1")}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlatformKey(confirmAction)}
                      disabled={actionLoading}
                      className={cn(secondaryActionClass, "flex-1", confirmAction === "revoke" ? "text-red-600 dark:text-red-400" : "text-accent")}
                    >
                      {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {confirmAction === "assign" ? "Assign platform key" : "Revoke access"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  {!selectedOrg.uses_platform_key && (
                    <button type="button" onClick={() => setConfirmAction("assign")} className="text-[13px] font-medium text-accent hover:underline">
                      {selectedOrg.paystack_connected ? "Use Recurra's platform key instead" : "Assign Recurra's platform key"}
                    </button>
                  )}
                  {(selectedOrg.uses_platform_key || (selectedOrg.recurra_keys_managed && selectedOrg.paystack_connected)) && (
                    <button type="button" onClick={() => setConfirmAction("revoke")} className="text-[13px] font-medium text-red-600 hover:underline dark:text-red-400">
                      {selectedOrg.uses_platform_key ? "Revoke platform key" : "Revoke keys Recurra set"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}
