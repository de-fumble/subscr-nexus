import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { differenceInDays } from "date-fns";
import { AlertTriangle, Building2, Key, KeyRound, RefreshCw, SearchX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SegmentedControl } from "@/components/SegmentedControl";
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
  type Tone,
} from "@/components/pageKit";
import { cn } from "@/lib/utils";

interface OrganizationWithLicense {
  id: string;
  org_name: string;
  email: string;
  created_at: string;
  is_suspended: boolean;
  kyc_verified: boolean;
  license?: {
    id: string;
    plan_type: string;
    status: string;
    purchased_at: string;
    expires_at: string;
    amount: number;
  } | null;
}

const PLAN_LABELS: Record<string, string> = {
  "3_months": "3 months",
  "6_months": "6 months",
  "1_year": "1 year",
  "2_years": "2 years",
};

type Filter = "all" | "active" | "expiring" | "expired" | "none";
type LicenseState = { key: Exclude<Filter, "all">; label: string; tone: Tone; days: number | null };

const PAGE_SIZE = 25;

function licenseState(license: OrganizationWithLicense["license"]): LicenseState {
  if (!license) return { key: "none", label: "No licence", tone: "neutral", days: null };
  const days = differenceInDays(new Date(license.expires_at), new Date());
  if (days < 0) return { key: "expired", label: "Expired", tone: "critical", days };
  if (days <= 30) return { key: "expiring", label: `${days} day${days === 1 ? "" : "s"} left`, tone: "warning", days };
  return { key: "active", label: "Active", tone: "positive", days };
}

export default function SuperAdminLicenses() {
  const navigate = useNavigate();
  const { hasPanelAccess, loading: authLoading } = useSuperadmin();
  const [organizations, setOrganizations] = useState<OrganizationWithLicense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);

  const fetchData = async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    try {
      const { data: orgs, error: orgsError } = await supabase
        .from("organizations")
        .select("id, org_name, email, created_at, is_suspended, kyc_verified")
        .order("created_at", { ascending: false });
      if (orgsError) throw orgsError;

      const { data: licenses, error: licensesError } = await supabase.from("licenses").select("*").in("status", ["active"]);
      if (licensesError) throw licensesError;

      setOrganizations(orgs.map((org) => ({ ...org, license: licenses?.find((l) => l.org_id === org.id) || null })));
    } catch (error: unknown) {
      console.error("Error fetching data:", error);
      toast.error(error instanceof Error ? error.message : "Failed to fetch data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (hasPanelAccess) fetchData();
  }, [hasPanelAccess]);

  const withState = useMemo(() => organizations.map((org) => ({ org, state: licenseState(org.license) })), [organizations]);

  const counts = useMemo(() => {
    const c = { active: 0, expiring: 0, expired: 0, none: 0 };
    withState.forEach(({ state }) => c[state.key]++);
    return c;
  }, [withState]);

  const visible = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return withState.filter(({ org, state }) => {
      // "Active" means licensed today, including licences about to run out
      if (filter === "active" ? state.key !== "active" && state.key !== "expiring" : filter !== "all" && state.key !== filter) return false;
      return !q || org.org_name.toLowerCase().includes(q) || org.email.toLowerCase().includes(q);
    });
  }, [withState, filter, searchQuery]);

  useEffect(() => setPage(1), [filter, searchQuery]);

  if (authLoading || loading) return <PremiumLoader fullScreen message="Loading licenses..." variant="list" />;
  if (!hasPanelAccess) return null;

  const rows = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <AdminPage
      title="Licenses"
      description="Which organisations hold a current licence, and whose is about to run out."
      actions={
        <button onClick={() => fetchData(true)} disabled={refreshing} className={headerIconButton} aria-label="Refresh" title="Refresh">
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
        </button>
      }
    >
      <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Key} tone="accent" label="Active" value={counts.active + counts.expiring} detail={`of ${organizations.length} organisations`} onClick={() => setFilter("active")} />
        <StatTile icon={AlertTriangle} tone={counts.expiring ? "warning" : "neutral"} label="Expiring in 30 days" value={counts.expiring} onClick={() => setFilter("expiring")} />
        <StatTile icon={AlertTriangle} tone={counts.expired ? "critical" : "neutral"} label="Expired" value={counts.expired} onClick={() => setFilter("expired")} />
        <StatTile icon={KeyRound} label="No licence" value={counts.none} onClick={() => setFilter("none")} />
      </section>

      <Panel>
        <div className="flex flex-col gap-2.5 border-b border-black/[0.05] px-4 py-3 sm:flex-row sm:items-center sm:px-5 dark:border-white/[0.06]">
          <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Name or email" className="sm:w-64" />
          <div className="-mx-1 overflow-x-auto px-1 scrollbar-hide sm:ml-auto">
            <SegmentedControl<Filter>
              label="Licence status"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "active", label: "Active" },
                { value: "expiring", label: "Expiring" },
                { value: "expired", label: "Expired" },
                { value: "none", label: "None" },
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
              {rows.map(({ org, state }) => (
                <li key={org.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/superadmin/organization/${org.id}`)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-black/[0.018] sm:px-5 dark:hover:bg-white/[0.025]"
                  >
                    <Initials name={org.org_name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium text-black dark:text-white">{org.org_name}</p>
                      <p className="truncate text-[12px] text-black/45 dark:text-white/40">
                        {org.license ? `${PLAN_LABELS[org.license.plan_type] || org.license.plan_type} · expires ${formatDate(org.license.expires_at)}` : org.email}
                      </p>
                    </div>
                    <div className="hidden shrink-0 items-center gap-2 sm:flex">
                      <StatusPill tone={org.kyc_verified ? "positive" : "neutral"}>{org.kyc_verified ? "KYC verified" : "KYC pending"}</StatusPill>
                    </div>
                    <StatusPill tone={state.tone}>{state.label}</StatusPill>
                  </button>
                </li>
              ))}
            </ul>
            <Pager page={page} pageCount={Math.ceil(visible.length / PAGE_SIZE)} onPage={setPage} total={visible.length} pageSize={PAGE_SIZE} />
          </>
        )}
      </Panel>
    </AdminPage>
  );
}
