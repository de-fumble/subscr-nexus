import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Building2, ChevronRight, Mail, SearchX } from "lucide-react";
import { useSuperadmin } from "@/hooks/useSuperadmin";
import { PremiumLoader } from "@/components/PremiumLoader";
import { SuperAdminMessageDialog } from "@/components/SuperAdminMessageDialog";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  AdminPage,
  EmptyState,
  Initials,
  Pager,
  Panel,
  SearchField,
  StatusPill,
  formatDate,
  listDivider,
  naira,
  tableCell,
  tableHeadCell,
  tableRow,
} from "@/components/pageKit";

interface Organization {
  id: string;
  org_name: string;
  email: string;
  created_at: string;
  is_suspended: boolean;
  paystack_connected: boolean;
  recurra_handling_request?: boolean;
  uses_platform_key?: boolean | null;
  processing_cap?: number | null;
  processed_volume?: number;
  total_plans: number;
  active_plans: number;
  active_subscribers: number;
  total_subscribers: number;
  total_revenue: number;
  transaction_count: number;
  mrr: number;
  arr: number;
  defaulted_subscribers: number;
}

type Filter = "all" | "active" | "suspended" | "no-gateway";
type Sort = "newest" | "revenue" | "subscribers" | "name";

const PAGE_SIZE = 25;

function GatewayLine({ org }: { org: Organization }) {
  if (org.processing_cap != null && (org.processed_volume ?? 0) >= Number(org.processing_cap)) {
    return <span className="text-red-600 dark:text-red-400">Cap reached · paused</span>;
  }
  if (org.paystack_connected) return <span>Own Paystack keys</span>;
  if (org.uses_platform_key) return <span className="text-violet-600 dark:text-violet-400">Platform key</span>;
  if (org.recurra_handling_request) return <span className="text-blue-600 dark:text-blue-400">Requested platform key</span>;
  return <span className="text-red-600 dark:text-red-400">Payments locked</span>;
}

export default function SuperAdminOrganizations() {
  const navigate = useNavigate();
  const { hasPanelAccess, loading: authLoading, invokeSuperadmin } = useSuperadmin();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (hasPanelAccess) fetchOrganizations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPanelAccess]);

  const fetchOrganizations = async () => {
    try {
      const data = await invokeSuperadmin("get_all_organizations");
      setOrganizations(data.organizations);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.error("Error fetching organizations:", error);
      toast.error(error.message || "Failed to fetch organizations");
    } finally {
      setLoading(false);
    }
  };

  const counts = useMemo(
    () => ({
      all: organizations.length,
      active: organizations.filter((o) => !o.is_suspended).length,
      suspended: organizations.filter((o) => o.is_suspended).length,
      noGateway: organizations.filter((o) => !o.paystack_connected && !o.uses_platform_key).length,
    }),
    [organizations],
  );

  const visible = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = organizations.filter((org) => {
      if (filter === "active" && org.is_suspended) return false;
      if (filter === "suspended" && !org.is_suspended) return false;
      if (filter === "no-gateway" && (org.paystack_connected || org.uses_platform_key)) return false;
      if (!q) return true;
      return org.org_name.toLowerCase().includes(q) || org.email.toLowerCase().includes(q);
    });
    const sorted = [...list];
    if (sort === "newest") sorted.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    if (sort === "revenue") sorted.sort((a, b) => (b.total_revenue || 0) - (a.total_revenue || 0));
    if (sort === "subscribers") sorted.sort((a, b) => (b.active_subscribers || 0) - (a.active_subscribers || 0));
    if (sort === "name") sorted.sort((a, b) => a.org_name.localeCompare(b.org_name));
    return sorted;
  }, [organizations, filter, sort, searchQuery]);

  useEffect(() => setPage(1), [filter, sort, searchQuery]);

  if (authLoading || loading) {
    return <PremiumLoader fullScreen message="Loading organizations directory..." variant="list" />;
  }
  if (!hasPanelAccess) return null;

  const pageCount = Math.ceil(visible.length / PAGE_SIZE);
  const rows = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const open = (org: Organization) => navigate(`/superadmin/organization/${org.id}`);

  // The dialog renders in a portal, but React still bubbles its clicks up to the
  // row; the wrapper keeps typing in the email from opening the organisation.
  const emailButton = (org: Organization) => (
    <span onClick={(e) => e.stopPropagation()} className="contents">
    <SuperAdminMessageDialog
      organization={org}
      trigger={
        <button
          type="button"
          aria-label={`Email ${org.org_name}`}
          className="flex h-8 w-8 items-center justify-center rounded-full text-black/35 transition-[background-color,color,transform] duration-150 ease-apple hover:bg-black/[0.06] hover:text-black/75 active:scale-90 dark:text-white/40 dark:hover:bg-white/10"
        >
          <Mail className="h-4 w-4" />
        </button>
      }
    />
    </span>
  );

  return (
    <AdminPage
      title="Organizations"
      description={`${counts.all.toLocaleString()} businesses on Recurra · ${counts.active.toLocaleString()} active`}
    >
      <Panel bodyClassName="min-w-0">
        <div className="flex flex-col gap-2.5 border-b border-black/[0.05] px-4 py-3 sm:flex-row sm:items-center sm:px-5 dark:border-white/[0.06]">
          <SearchField value={searchQuery} onChange={setSearchQuery} placeholder="Name or email" className="sm:w-64" />
          <div className="flex items-center gap-2 sm:ml-auto">
            <div className="-mx-1 min-w-0 flex-1 overflow-x-auto px-1 scrollbar-hide sm:flex-none">
              <SegmentedControl<Filter>
                label="Filter"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "All" },
                  { value: "active", label: "Active" },
                  { value: "suspended", label: `Suspended${counts.suspended ? ` ${counts.suspended}` : ""}` },
                  { value: "no-gateway", label: "Locked" },
                ]}
              />
            </div>
            <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
              <SelectTrigger className="h-8 w-[124px] shrink-0 rounded-full border-none bg-black/[0.05] px-3 text-[12px] font-medium dark:bg-white/[0.08]" aria-label="Sort">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="revenue">Revenue</SelectItem>
                <SelectItem value="subscribers">Subscribers</SelectItem>
                <SelectItem value="name">Name</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {rows.length === 0 ? (
          searchQuery || filter !== "all" ? (
            <EmptyState icon={SearchX} title="No matches" description="No organisation fits this search or filter." />
          ) : (
            <EmptyState icon={Building2} title="No organisations yet" description="Businesses appear here as soon as they sign up." />
          )
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-black/[0.05] dark:border-white/[0.06]">
                    <th className={tableHeadCell}>Organization</th>
                    <th className={tableHeadCell}>Status</th>
                    <th className={cn(tableHeadCell, "text-right")}>Subscribers</th>
                    <th className={cn(tableHeadCell, "hidden text-right lg:table-cell")}>Plans</th>
                    <th className={cn(tableHeadCell, "text-right")}>Revenue</th>
                    <th className={cn(tableHeadCell, "hidden text-right xl:table-cell")}>Joined</th>
                    <th className={cn(tableHeadCell, "w-[88px]")}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className={listDivider}>
                  {rows.map((org) => (
                    <tr key={org.id} onClick={() => open(org)} className={cn(tableRow, "group cursor-pointer")}>
                      <td className={tableCell}>
                        <div className="flex min-w-0 items-center gap-3">
                          <Initials name={org.org_name} />
                          <div className="min-w-0">
                            <p className="max-w-[240px] truncate text-[13px] font-semibold text-black dark:text-white">{org.org_name}</p>
                            <p className="max-w-[240px] truncate text-[12px] text-black/40 dark:text-white/40">{org.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className={tableCell}>
                        {org.is_suspended ? <StatusPill tone="critical">Suspended</StatusPill> : <StatusPill tone="positive">Active</StatusPill>}
                        <p className="mt-1 text-[11px] text-black/40 dark:text-white/40">
                          <GatewayLine org={org} />
                        </p>
                      </td>
                      <td className={cn(tableCell, "text-right tabular-nums")}>
                        <p className="text-[13px] font-medium text-black dark:text-white">{(org.active_subscribers || 0).toLocaleString()}</p>
                        {org.defaulted_subscribers > 0 && <p className="text-[11px] text-red-500">{org.defaulted_subscribers} defaulted</p>}
                      </td>
                      <td className={cn(tableCell, "hidden text-right text-[13px] text-black/60 tabular-nums lg:table-cell dark:text-white/55")}>
                        {org.active_plans}
                        <span className="text-black/30 dark:text-white/30"> / {org.total_plans}</span>
                      </td>
                      <td className={cn(tableCell, "text-right tabular-nums")}>
                        <p className="text-[13px] font-semibold text-black dark:text-white">{naira(org.total_revenue)}</p>
                        {org.mrr > 0 && <p className="text-[11px] text-black/40 dark:text-white/40">{naira(org.mrr)} MRR</p>}
                      </td>
                      <td className={cn(tableCell, "hidden whitespace-nowrap text-right text-[12px] text-black/45 tabular-nums xl:table-cell dark:text-white/40")}>
                        {formatDate(org.created_at)}
                      </td>
                      <td className={tableCell}>
                        <div className="flex items-center justify-end gap-1">
                          {emailButton(org)}
                          <ChevronRight className="h-4 w-4 text-black/20 transition-[color,transform] duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-black/50 dark:text-white/25" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phones */}
            <ul className={cn("md:hidden", listDivider)}>
              {rows.map((org) => (
                <li key={org.id}>
                  <button
                    type="button"
                    onClick={() => open(org)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors active:bg-black/[0.03]"
                  >
                    <Initials name={org.org_name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="truncate text-[14px] font-semibold text-black dark:text-white">{org.org_name}</p>
                        <p className="shrink-0 text-[13px] font-semibold text-black tabular-nums dark:text-white">{naira(org.total_revenue)}</p>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-3">
                        {org.is_suspended ? <StatusPill tone="critical">Suspended</StatusPill> : <StatusPill tone="positive">Active</StatusPill>}
                        <span className="truncate text-[12px] text-black/45 tabular-nums dark:text-white/40">
                          {(org.active_subscribers || 0).toLocaleString()} subscribers
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-black/20 dark:text-white/25" />
                  </button>
                </li>
              ))}
            </ul>

            <Pager page={page} pageCount={pageCount} onPage={setPage} total={visible.length} pageSize={PAGE_SIZE} />
          </>
        )}
      </Panel>
    </AdminPage>
  );
}
