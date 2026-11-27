import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, Clock, Copy, Link2, Receipt, SearchX, Users, Wallet } from "lucide-react";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  EmptyState,
  Initials,
  Pager,
  Panel,
  SearchField,
  StatTile,
  StatusPill,
  formatDate,
  formatDateTime,
  formatRelative,
  listDivider,
  naira,
} from "@/components/pageKit";
import { cn } from "@/lib/utils";

export interface OrgPaymentTransaction {
  id: string;
  amount: number;
  payer_name: string | null;
  payer_email: string | null;
  reference: string | null;
  paid_at: string;
}

export interface OrgPaymentLink {
  id: string;
  name: string;
  description: string | null;
  amount: number;
  currency: string;
  is_active: boolean;
  created_at: string;
  payment_count: number;
  total_collected: number;
  last_paid_at: string | null;
  transactions: OrgPaymentTransaction[];
}

export interface OrgPaymentsData {
  payments: OrgPaymentLink[];
  summary: {
    links: number;
    active_links: number;
    payment_count: number;
    total_collected: number;
    unique_payers: number;
    last_paid_at: string | null;
  };
}

type Filter = "all" | "active" | "archived";
const PAGE_SIZE = 20;
/** Payments shown per link before "Show all" */
const PREVIEW = 8;

function ReferenceChip({ reference }: { reference: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      toast.error("Couldn't copy");
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      title="Copy reference"
      className="inline-flex max-w-[160px] items-center gap-1 rounded-full bg-black/[0.04] px-2 py-0.5 font-mono text-[11px] text-black/55 transition-colors hover:bg-black/[0.07] dark:bg-white/[0.06] dark:text-white/50"
    >
      <span className="truncate">{reference}</span>
      {copied ? <Check className="h-3 w-3 shrink-0 text-accent" /> : <Copy className="h-3 w-3 shrink-0 opacity-60" />}
    </button>
  );
}

function LinkRow({ link }: { link: OrgPaymentLink }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? link.transactions : link.transactions.slice(0, PREVIEW);

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-black/[0.018] sm:px-5 dark:hover:bg-white/[0.025]"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-black/[0.04] text-black/45 dark:bg-white/[0.06] dark:text-white/45">
          <Link2 className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[14px] font-medium text-black dark:text-white">{link.name}</p>
            {!link.is_active && <StatusPill tone="neutral">Archived</StatusPill>}
          </div>
          <p className="truncate text-[12px] text-black/45 dark:text-white/40">
            {naira(link.amount)} · created {formatDate(link.created_at)}
            {link.last_paid_at ? ` · last paid ${formatRelative(link.last_paid_at)}` : " · never paid"}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[14px] font-semibold text-black tabular-nums dark:text-white">{naira(link.total_collected)}</p>
          <p className="text-[11px] text-black/40 tabular-nums dark:text-white/40">
            {link.payment_count} {link.payment_count === 1 ? "payment" : "payments"}
          </p>
        </div>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-black/25 transition-transform duration-200 ease-apple dark:text-white/25", open && "rotate-180")} />
      </button>

      {open && (
        <div className="animate-rise-in px-4 pb-4 sm:px-5">
          {link.description && <p className="mb-3 text-[13px] leading-relaxed text-black/60 dark:text-white/55">{link.description}</p>}
          {link.transactions.length === 0 ? (
            <p className="rounded-[12px] bg-black/[0.025] px-4 py-3 text-[13px] text-black/45 dark:bg-white/[0.04] dark:text-white/40">No one has paid this link yet.</p>
          ) : (
            <div className="overflow-hidden rounded-[12px] border border-black/[0.06] dark:border-white/10">
              <ul className={listDivider}>
                {shown.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5">
                    <Initials name={t.payer_name || t.payer_email} className="h-7 w-7 text-[10px]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-black dark:text-white">{t.payer_name || t.payer_email || "Unknown payer"}</p>
                      <p className="truncate text-[11px] text-black/45 tabular-nums dark:text-white/40">
                        {t.payer_name && t.payer_email ? `${t.payer_email} · ` : ""}
                        {formatDateTime(t.paid_at)}
                      </p>
                    </div>
                    {t.reference && (
                      <span className="order-last w-full pl-10 sm:order-none sm:w-auto sm:pl-0">
                        <ReferenceChip reference={t.reference} />
                      </span>
                    )}
                    <p className="text-[13px] font-semibold text-black tabular-nums dark:text-white">{naira(t.amount)}</p>
                  </li>
                ))}
              </ul>
              {link.transactions.length > PREVIEW && (
                <button
                  type="button"
                  onClick={() => setShowAll((s) => !s)}
                  className="w-full border-t border-black/[0.06] px-3.5 py-2 text-[12px] font-medium text-accent transition-colors hover:bg-black/[0.02] dark:border-white/10"
                >
                  {showAll ? "Show fewer" : `Show all ${link.transactions.length}`}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export function OrgPaymentsTab({ data, loading, failed, onRetry }: { data: OrgPaymentsData | null; loading: boolean; failed: boolean; onRetry: () => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.payments || []).filter((link) => {
      if (filter === "active" && !link.is_active) return false;
      if (filter === "archived" && link.is_active) return false;
      if (!q) return true;
      // Matches the link itself or anyone who paid it
      return (
        `${link.name} ${link.description ?? ""}`.toLowerCase().includes(q) ||
        link.transactions.some((t) => `${t.payer_name ?? ""} ${t.payer_email ?? ""} ${t.reference ?? ""}`.toLowerCase().includes(q))
      );
    });
  }, [data, query, filter]);

  useEffect(() => setPage(1), [query, filter]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton h-[92px] rounded-[18px]" />
        ))}
      </div>
    );
  }

  if (failed || !data) {
    return (
      <Panel>
        <EmptyState
          icon={Receipt}
          title="Couldn't load payments"
          description="Something went wrong fetching this organisation's standard payments."
          action={
            <button onClick={onRetry} className="text-[13px] font-medium text-accent hover:underline">
              Try again
            </button>
          }
        />
      </Panel>
    );
  }

  const { summary } = data;
  const archived = summary.links - summary.active_links;
  const rows = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      <section className="stagger-rows grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Link2} label="Payment links" value={summary.links} detail={`${summary.active_links} active · ${archived} archived`} />
        <StatTile icon={Wallet} tone="accent" label="Collected" value={naira(summary.total_collected)} detail="All time" />
        <StatTile icon={Users} label="Payments" value={summary.payment_count} detail={`From ${summary.unique_payers} ${summary.unique_payers === 1 ? "payer" : "payers"}`} />
        <StatTile icon={Clock} label="Last payment" value={summary.last_paid_at ? formatRelative(summary.last_paid_at) : "—"} detail={summary.last_paid_at ? formatDate(summary.last_paid_at) : "None yet"} />
      </section>

      <Panel>
        <div className="flex flex-col gap-2.5 border-b border-black/[0.05] px-4 py-3 sm:flex-row sm:items-center sm:px-5 dark:border-white/[0.06]">
          <SearchField value={query} onChange={setQuery} placeholder="Link, payer or reference" className="sm:w-64" />
          <div className="sm:ml-auto">
            <SegmentedControl<Filter>
              label="Link status"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "active", label: "Active" },
                { value: "archived", label: "Archived" },
              ]}
            />
          </div>
        </div>

        {summary.links === 0 ? (
          <EmptyState icon={Receipt} title="No standard payments" description="This organisation hasn't created a payment link yet." />
        ) : rows.length === 0 ? (
          <EmptyState icon={SearchX} title="No matches" description="No link or payer fits this search." />
        ) : (
          <>
            <ul className={listDivider}>
              {rows.map((link) => (
                <LinkRow key={link.id} link={link} />
              ))}
            </ul>
            <Pager page={page} pageCount={Math.ceil(visible.length / PAGE_SIZE)} onPage={setPage} total={visible.length} pageSize={PAGE_SIZE} />
          </>
        )}
      </Panel>

      <p className="px-1 text-[12px] text-black/40 dark:text-white/35">Read-only. The organisation manages its own payment links.</p>
    </>
  );
}
