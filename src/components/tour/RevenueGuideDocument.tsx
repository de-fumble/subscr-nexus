import type { ReactNode } from "react";
import { Document, Font, Page, Path, Rect, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";

// Whole words only: react-pdf hyphenates by default ("Re-curra")
Font.registerHyphenationCallback((word) => [word]);

const A4_HEIGHT = 841.89;

/*
 * "How Recurra calculates your revenue": the guide offered at the end of the tour.
 * Every formula here mirrors the code that produces the figure (fetch-paystack-analytics
 * and the dashboard pages). Change one, change the other.
 *
 * Uses the built-in Helvetica so it renders offline; Helvetica has no ₦ glyph, so
 * amounts are written "NGN".
 */

const C = {
  ink: "#0B1F1F",
  body: "#33403F",
  muted: "#6B7776",
  hair: "#DCE3E2",
  deep: "#0F3D3D", // sidebar, hsl(180 60% 15%)
  logo: "#134E4E",
  teal: "#02A1A1", // brand, hsl(180 97% 32%)
  tealSoft: "#E6F6F6",
  loop: "#2D9191",
  orange: "#F6A04D",
  orangeSoft: "#FEF3E8",
};

const s = StyleSheet.create({
  page: { fontFamily: "Helvetica", fontSize: 10, color: C.body, paddingTop: 64, paddingBottom: 64, paddingHorizontal: 52, lineHeight: 1.5 },
  // Running header and footer
  runHead: { position: "absolute", top: 26, left: 52, right: 52, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  runHeadText: { fontSize: 8, color: C.muted, letterSpacing: 0.6, textTransform: "uppercase" },
  runFoot: { position: "absolute", top: A4_HEIGHT - 46, left: 52, right: 52, flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.5, borderTopColor: C.hair, paddingTop: 8 },
  runFootText: { fontSize: 8, color: C.muted },

  // Cover
  cover: { padding: 0, fontFamily: "Helvetica", color: "#FFFFFF", backgroundColor: C.deep },
  coverInner: { flex: 1, paddingHorizontal: 56, paddingTop: 72, paddingBottom: 56, justifyContent: "space-between" },
  coverEyebrow: { fontSize: 9, letterSpacing: 1.4, textTransform: "uppercase", color: "#9FD9D9", marginTop: 40 },
  coverTitle: { fontFamily: "Helvetica-Bold", fontSize: 34, lineHeight: 1.15, marginTop: 12, color: "#FFFFFF" },
  coverLead: { fontSize: 12, lineHeight: 1.55, marginTop: 18, color: "#CFE7E7", maxWidth: 400 },
  coverMetaRow: { flexDirection: "row", borderTopWidth: 0.5, borderTopColor: "#3A6A6A", paddingTop: 16 },
  coverMetaCol: { flex: 1 },
  coverMetaLabel: { fontSize: 8, letterSpacing: 1, textTransform: "uppercase", color: "#8DBDBD" },
  coverMetaValue: { fontSize: 11, marginTop: 4, color: "#FFFFFF", fontFamily: "Helvetica-Bold" },
  coverBar: { height: 6, flexDirection: "row" },

  // Content
  h1: { fontFamily: "Helvetica-Bold", fontSize: 18, lineHeight: 1.25, color: C.ink, marginBottom: 6 },
  sectionNo: { fontFamily: "Helvetica-Bold", fontSize: 9, color: C.teal, letterSpacing: 1, marginBottom: 4 },
  lead: { fontSize: 10.5, color: C.muted, marginBottom: 10 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 11.5, color: C.ink, marginTop: 14, marginBottom: 4 },
  p: { marginBottom: 6 },
  bulletRow: { flexDirection: "row", marginBottom: 3, paddingRight: 8 },
  bulletDot: { width: 12, color: C.teal, fontFamily: "Helvetica-Bold" },
  bulletText: { flex: 1 },
  formula: { backgroundColor: C.tealSoft, borderLeftWidth: 2.5, borderLeftColor: C.teal, paddingVertical: 8, paddingHorizontal: 12, marginVertical: 8, borderRadius: 3 },
  formulaLabel: { fontSize: 7.5, letterSpacing: 1, textTransform: "uppercase", color: C.teal, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  formulaText: { fontFamily: "Courier-Bold", fontSize: 10, color: C.ink },
  note: { backgroundColor: C.orangeSoft, borderLeftWidth: 2.5, borderLeftColor: C.orange, paddingVertical: 7, paddingHorizontal: 12, marginVertical: 8, borderRadius: 3 },
  noteLabel: { fontSize: 7.5, letterSpacing: 1, textTransform: "uppercase", color: "#B5651D", fontFamily: "Helvetica-Bold", marginBottom: 2 },
  table: { borderWidth: 0.5, borderColor: C.hair, borderRadius: 3, marginVertical: 8 },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: C.hair },
  trLast: { flexDirection: "row" },
  th: { flex: 1, paddingVertical: 5, paddingHorizontal: 8, fontSize: 8, fontFamily: "Helvetica-Bold", color: C.muted, textTransform: "uppercase", letterSpacing: 0.5, backgroundColor: "#F4F7F7" },
  td: { flex: 1, paddingVertical: 5, paddingHorizontal: 8, fontSize: 9.5 },
  tdNum: { flex: 1, paddingVertical: 5, paddingHorizontal: 8, fontSize: 9.5, textAlign: "right" },
  tdStrong: { fontFamily: "Helvetica-Bold", color: C.ink },
  tocRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: C.hair },
  tocNo: { width: 26, fontFamily: "Helvetica-Bold", color: C.teal },
  tocTitle: { flex: 1, color: C.ink },
  tocHint: { color: C.muted, fontSize: 9 },
});

function Logo({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Rect x={0} y={0} width={200} height={200} rx={20} ry={20} fill={C.logo} />
      <Path d="M150 100C150 127.614 127.614 150 100 150C72.3858 150 50 127.614 50 100C50 72.3858 72.3858 50 100 50C110 50 119.5 53 127.5 58" stroke={C.loop} strokeWidth={10} strokeLinecap="round" fill="none" />
      <Path d="M145 105L150 100L155 105" stroke={C.loop} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M85 130V70H110C121.046 70 130 78.9543 130 90C130 101.046 121.046 110 110 110H85L115 130" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M110 85C112.761 85 115 87.2386 115 90" stroke={C.orange} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M110 78C116.627 78 122 83.3726 122 90" stroke={C.orange} strokeWidth={4} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

const Bullet = ({ children }: { children: ReactNode }) => (
  <View style={s.bulletRow} wrap={false}>
    <Text style={s.bulletDot}>•</Text>
    <Text style={s.bulletText}>{children}</Text>
  </View>
);

const Formula = ({ label = "Formula", children }: { label?: string; children: ReactNode }) => (
  <View style={s.formula} wrap={false}>
    <Text style={s.formulaLabel}>{label}</Text>
    <Text style={s.formulaText}>{children}</Text>
  </View>
);

const Note = ({ label = "Good to know", children }: { label?: string; children: ReactNode }) => (
  <View style={s.note} wrap={false}>
    <Text style={s.noteLabel}>{label}</Text>
    <Text>{children}</Text>
  </View>
);

function Table({ head, rows, numeric = [], widths }: { head: string[]; rows: (string | { v: string; strong?: boolean })[][]; numeric?: number[]; widths?: number[] }) {
  const flex = (i: number) => ({ flex: widths?.[i] ?? 1 });
  return (
    <View style={s.table} wrap={false}>
      <View style={s.tr}>
        {head.map((h, i) => (
          <Text key={h} style={[s.th, flex(i), numeric.includes(i) ? { textAlign: "right" } : {}]}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={r === rows.length - 1 ? s.trLast : s.tr}>
          {row.map((cell, i) => {
            const value = typeof cell === "string" ? cell : cell.v;
            const strong = typeof cell !== "string" && cell.strong;
            return (
              <Text key={i} style={[numeric.includes(i) ? s.tdNum : s.td, flex(i), strong ? s.tdStrong : {}]}>
                {value}
              </Text>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Section({ no, title, lead, children }: { no: string; title: string; lead?: string; children: ReactNode }) {
  return (
    // Each section opens a fresh page, so a title is never stranded at the foot of one
    <View break>
      <View wrap={false} minPresenceAhead={200}>
        <Text style={s.sectionNo}>SECTION {no}</Text>
        <Text style={s.h1}>{title}</Text>
        {lead && <Text style={s.lead}>{lead}</Text>}
      </View>
      {children}
    </View>
  );
}

const SECTIONS = [
  ["01", "Where the numbers come from", "Paystack, Recurra's records, and the data source switch"],
  ["02", "Gross, refunds and net revenue", "The one ledger every screen uses"],
  ["03", "Total revenue and revenue by plan", "The overview's headline and pie chart"],
  ["04", "Collections and monthly trends", "Charts, current month and growth"],
  ["05", "Recurring revenue and per-subscriber figures", "MRR, ARPU, churn and growth"],
  ["06", "Payments, issues and limits", "Standard payments, failed payments, fees and caps"],
  ["07", "Why figures can differ elsewhere", "Comparing Recurra with Paystack and exports"],
];

export interface RevenueGuideProps {
  orgName?: string | null;
  generatedAt?: Date;
}

export function RevenueGuideDocument({ orgName, generatedAt = new Date() }: RevenueGuideProps) {
  const date = generatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <Document title="How Recurra calculates your revenue" author="Recurra" subject="Revenue calculations guide" creator="Recurra">
      {/* ── Cover ───────────────────────────────────────────── */}
      <Page size="A4" style={s.cover}>
        <View style={s.coverInner}>
          <View>
            <Logo size={52} />
            <Text style={s.coverEyebrow}>Recurra guide</Text>
            <Text style={s.coverTitle}>How Recurra calculates{"\n"}your revenue</Text>
            <Text style={s.coverLead}>
              Every figure on your dashboard, explained: where it comes from, the exact formula behind it, and a worked example. Keep it handy when you reconcile with Paystack or
              report to your team.
            </Text>
          </View>
          <View style={s.coverMetaRow}>
            <View style={s.coverMetaCol}>
              <Text style={s.coverMetaLabel}>Prepared for</Text>
              <Text style={s.coverMetaValue}>{orgName || "Your organisation"}</Text>
            </View>
            <View style={s.coverMetaCol}>
              <Text style={s.coverMetaLabel}>Generated</Text>
              <Text style={s.coverMetaValue}>{date}</Text>
            </View>
            <View style={s.coverMetaCol}>
              <Text style={s.coverMetaLabel}>Currency</Text>
              <Text style={s.coverMetaValue}>Nigerian Naira (NGN)</Text>
            </View>
          </View>
        </View>
        <View style={s.coverBar}>
          <View style={{ flex: 5, backgroundColor: C.teal }} />
          <View style={{ flex: 1, backgroundColor: C.orange }} />
        </View>
      </Page>

      {/* ── Body ────────────────────────────────────────────── */}
      <Page size="A4" style={s.page}>
        <View style={s.runHead} fixed>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Logo size={14} />
            <Text style={[s.runHeadText, { marginLeft: 6, color: C.deep, fontFamily: "Helvetica-Bold" }]}>Recurra</Text>
          </View>
          <Text style={s.runHeadText}>Revenue calculations guide</Text>
        </View>
        <View style={s.runFoot} fixed>
          <Text style={s.runFootText}>{orgName ? `${orgName} · ` : ""}Generated {date}</Text>
          <Text style={s.runFootText} render={({ pageNumber, totalPages }) => `Page ${pageNumber - 1} of ${totalPages - 1}`} />
        </View>

        {/* Contents */}
        <View>
          <Text style={s.sectionNo}>CONTENTS</Text>
          <Text style={s.h1}>What's inside</Text>
          <Text style={s.lead}>Read it front to back, or jump to the figure you're checking.</Text>
          {SECTIONS.map(([no, title, hint]) => (
            <View key={no} style={s.tocRow}>
              <Text style={s.tocNo}>{no}</Text>
              <Text style={s.tocTitle}>{title}</Text>
              <Text style={s.tocHint}>{hint}</Text>
            </View>
          ))}
          <Note label="The short version">
            Recurra adds up every successful payment made to your organisation, counts each one once, and subtracts refunds that belong to those payments. That figure, net
            revenue, is the same on the Overview, Analytics and All Transactions pages.
          </Note>
        </View>

        <Section no="01" title="Where the numbers come from" lead="Recurra builds your figures from two sources and merges them into one list of payments, called the ledger.">
          <Text style={s.h2} minPresenceAhead={110}>The two sources</Text>
          <Bullet>
            Paystack: the live record of transactions on the Paystack account your organisation uses. Only your organisation's payments are included: those for your plans and
            your payment links.
          </Bullet>
          <Bullet>Recurra's records: every payment Recurra saves when Paystack confirms it, through its webhook or a verification.</Bullet>
          <Text style={s.h2} minPresenceAhead={110}>The data source switch</Text>
          <Text style={s.p}>
            On the Overview you can choose Paystack (live) or Recurra (our records). With Paystack selected, Recurra reads Paystack's live data and fills gaps from its own
            records. With Recurra selected, only Recurra's records are used. That's faster, but it can miss payments Paystack confirmed while the webhook was unreachable.
          </Text>
          <Text style={s.h2} minPresenceAhead={110}>Each payment is counted once</Text>
          <Text style={s.p}>
            A payment that appears in both sources is counted once. Recurra matches them by payment reference. When a saved record has no reference, it's matched to a Paystack
            payment with the same amount made within two minutes.
          </Text>
          <Formula label="Which payments count">ledger = successful payments for your plans + successful payments to your links (duplicates removed)</Formula>
          <Note>Only successful payments count. Failed, abandoned and pending payments never add to revenue; they appear under Payment issues instead.</Note>
        </Section>

        <Section no="02" title="Gross, refunds and net revenue" lead="Three figures underpin everything else. Net revenue is the one shown as your revenue.">
          <Formula label="Gross revenue">gross = sum of the amount of every payment in the ledger</Formula>
          <Formula label="Refunded">refunded = sum of refunds matched to a payment in the ledger</Formula>
          <Formula label="Net revenue">net = gross - refunded</Formula>
          <Text style={s.h2} minPresenceAhead={110}>Which refunds are subtracted</Text>
          <Bullet>Only refunds that belong to one of your payments, matched by payment reference or Paystack transaction ID. Refunds for other organisations are never included.</Bullet>
          <Bullet>Only refunds that went through. Failed, declined and reversed refunds are ignored.</Bullet>
          <Bullet>A payment can never be refunded below zero: the amount taken off is capped at what the customer paid.</Bullet>
          <Text style={s.h2} minPresenceAhead={110}>Worked example</Text>
          <Table
            head={["Payment", "Plan", "Paid", "Refunded", "Net"]}
            numeric={[2, 3, 4]}
            rows={[
              ["REF-001", "Gold", "NGN 5,000", "NGN 2,000", "NGN 3,000"],
              ["REF-002", "Gold", "NGN 5,000", "-", "NGN 5,000"],
              ["REF-003", "Payment link", "NGN 1,000", "-", "NGN 1,000"],
              [{ v: "Total", strong: true }, "", { v: "NGN 11,000", strong: true }, { v: "NGN 2,000", strong: true }, { v: "NGN 9,000", strong: true }],
            ]}
          />
          <Text style={s.p}>Gross revenue is NGN 11,000, refunds are NGN 2,000, so net revenue, the figure on your dashboard, is NGN 9,000.</Text>
          <Note>
            Amounts are what customers paid. Paystack's processing fees and any Recurra fee are not subtracted, so the money that reaches your bank account is lower than net
            revenue.
          </Note>
        </Section>

        <Section no="03" title="Total revenue and revenue by plan" lead="The Overview's headline figure and its pie chart come straight from the ledger.">
          <Text style={s.h2} minPresenceAhead={110}>Total revenue</Text>
          <Formula label="Total revenue (Overview)">total revenue = net revenue, all time</Formula>
          <Text style={s.p}>
            This is the same number as Lifetime revenue on the Analytics page and the net total on All Transactions. If two of these ever disagree, refresh: they're calculated
            once, on Recurra's servers, and shared by every screen.
          </Text>
          <Text style={s.h2} minPresenceAhead={110}>Revenue by plan</Text>
          <Text style={s.p}>
            Each payment is assigned to the plan it paid for. Payments through payment links and Quick Checkout are grouped as one-time payments. Refunds come off the plan the
            refunded payment belongs to.
          </Text>
          <Formula label="A plan's slice">plan revenue = net revenue of payments for that plan</Formula>
          <Formula label="A plan's share">share % = plan revenue / net revenue x 100</Formula>
          <Text style={s.p}>The slices always add up to total revenue.</Text>
          <Table
            head={["Plan", "Net revenue", "Share"]}
            numeric={[1, 2]}
            rows={[
              ["Gold", "NGN 8,000", "88.9%"],
              ["One-time payments", "NGN 1,000", "11.1%"],
              [{ v: "Total", strong: true }, { v: "NGN 9,000", strong: true }, { v: "100%", strong: true }],
            ]}
          />
        </Section>

        <Section no="04" title="Collections and monthly trends" lead="How the charts turn the ledger into a timeline.">
          <Text style={s.h2} minPresenceAhead={110}>Collections chart (Overview)</Text>
          <Text style={s.p}>Net revenue collected on each day of the selected period: the last 7, 30 or 90 days. A day with no payments shows zero.</Text>
          <Formula label="Each point">day total = sum of net amounts paid that day</Formula>
          <Text style={s.h2} minPresenceAhead={110}>Monthly revenue (Analytics)</Text>
          <Text style={s.p}>
            Net revenue grouped by calendar month. Months are kept apart by year, so January 2025 and January 2026 are never combined.
          </Text>
          <Formula label="Current month revenue">current month = net revenue of payments made this calendar month</Formula>
          <Formula label="Revenue growth">growth % = (this month - last month) / last month x 100</Formula>
          <Text style={s.p}>Growth shows as 0% when there was no revenue last month, since there's nothing to compare with.</Text>
          <Table
            head={["Month", "Net revenue", "Growth"]}
            numeric={[1, 2]}
            rows={[
              ["September", "NGN 40,000", "-"],
              ["October", "NGN 50,000", "+25.0%"],
              ["November", "NGN 45,000", "-10.0%"],
            ]}
          />
          <Text style={s.h2} minPresenceAhead={110}>Revenue spreadsheet export</Text>
          <Text style={s.p}>
            Export on the Overview downloads the last 12 months, one row per month, with Gross, Refunded and Net columns. Net matches the monthly chart.
          </Text>
        </Section>

        <Section no="05" title="Recurring revenue and per-subscriber figures" lead="The subscription health figures on the Analytics page.">
          <Text style={s.h2} minPresenceAhead={110}>Active subscribers</Text>
          <Text style={s.p}>Subscriptions whose status on Paystack is active. Cancelled, non-renewing and attention (payment problem) subscriptions aren't counted.</Text>
          <Text style={s.h2} minPresenceAhead={110}>Monthly recurring revenue (MRR)</Text>
          <Text style={s.p}>Each active subscription is turned into what it brings in per month, then added up.</Text>
          <Formula label="MRR">MRR = sum of (price x charges per month) for every active subscription</Formula>
          <Table
            head={["Billing interval", "Charges per month", "NGN 12,000 plan adds"]}
            widths={[1.2, 1, 1.2]}
            numeric={[1, 2]}
            rows={[
              ["Daily", "x 30.42 (365 / 12)", "NGN 365,000"],
              ["Weekly", "x 4.33 (52 / 12)", "NGN 52,000"],
              ["Monthly", "x 1", "NGN 12,000"],
              ["Quarterly", "/ 3", "NGN 4,000"],
              ["Every 6 months", "/ 6", "NGN 2,000"],
              ["Yearly", "/ 12", "NGN 1,000"],
            ]}
          />
          <Text style={s.h2} minPresenceAhead={110}>Revenue per subscriber (ARPU)</Text>
          <Text style={s.p}>Recurra works out ARPU for each month, then averages the months that had revenue.</Text>
          <Formula label="ARPU for one month">month ARPU = month net revenue / ((subscribers at start + subscribers at end) / 2)</Formula>
          <Formula label="ARPU shown">ARPU = average of month ARPU over months with revenue</Formula>
          <Text style={s.p}>Before there's a month of data, ARPU falls back to total revenue / active subscribers.</Text>
          <Text style={s.h2} minPresenceAhead={110}>Churn rate</Text>
          <Formula label="Churn rate">churn % = subscribers lost this month / subscribers at the start of this month x 100</Formula>
          <Text style={s.p}>A subscriber counts as lost in the month their subscription became cancelled, non-renewing or attention.</Text>
          <Text style={s.h2} minPresenceAhead={110}>Subscriber growth</Text>
          <Formula label="Subscriber growth">growth % = (active now - subscribers at end of last month) / subscribers at end of last month x 100</Formula>
          <Table
            head={["Example", "Value"]}
            widths={[3, 1]}
            numeric={[1]}
            rows={[
              ["Subscribers at start of month", "40"],
              ["New this month", "12"],
              ["Lost this month", "2"],
              ["Subscribers at end of month", "50"],
              ["Churn: 2 / 40 x 100", { v: "5.0%", strong: true }],
              ["ARPU: NGN 45,000 / ((40 + 50) / 2)", { v: "NGN 1,000", strong: true }],
            ]}
          />
        </Section>

        <Section no="06" title="Payments, issues and limits" lead="Figures on the Standard Payments, Failed Payments and Settings pages.">
          <Text style={s.h2} minPresenceAhead={110}>Standard payments</Text>
          <Formula label="Collected">collected = sum of every payment made through your payment links (active and cancelled)</Formula>
          <Formula label="Average per link">average per link = collected / number of active links</Formula>
          <Text style={s.p}>Quick Checkout payments aren't payment links, so they're left out of these two figures. They are included in total revenue.</Text>
          <Text style={s.h2} minPresenceAhead={110}>Payment issues</Text>
          <Formula label="Payment issues">payment issues = abandoned checkouts + failed payments</Formula>
          <Bullet>Abandoned checkout: a customer opened the Paystack checkout but didn't finish paying.</Bullet>
          <Bullet>Failed payment: Paystack tried to charge the card and it was declined.</Bullet>
          <Text style={s.p}>Neither adds to revenue. The Auto Retry Queue can try failed subscription charges again; a retry that succeeds is counted like any other payment.</Text>
          <Text style={s.h2} minPresenceAhead={110}>Recurra platform fee</Text>
          <Text style={s.p}>
            If your payments run through Recurra's platform key, rather than your own Paystack keys, Recurra charges 2.5% of each payment. Revenue figures show what customers
            paid, before this fee.
          </Text>
          <Formula label="Platform fee">fee = payment amount x 2.5%</Formula>
          <Text style={s.h2} minPresenceAhead={110}>Processing limit</Text>
          <Text style={s.p}>
            Recurra may set a limit on how much it processes for your organisation. Processed volume is the total of all successful payments, subscriptions and payment links,
            before refunds. When it reaches the limit, payments pause until Recurra raises it, and a single payment that would go over the limit is refused.
          </Text>
          <Formula label="Room left">room left = limit - processed volume</Formula>
        </Section>

        <Section no="07" title="Why figures can differ elsewhere" lead="If a number doesn't match another report, it's usually one of these.">
          <Table
            head={["You compared with", "Why it can differ"]}
            widths={[0.8, 2]}
            rows={[
              ["Paystack dashboard", "Paystack shows the whole account, before refunds. Recurra shows only your organisation's payments, after refunds."],
              ["Your bank account", "Paystack fees, the Recurra platform fee and settlement timing come out before money reaches your bank."],
              ["Recurra's records (data source)", "Payments Paystack confirmed while the webhook was down appear only with Paystack selected."],
              ["Last month's export", "Refunds made since then reduce the net figure for the month of the original payment."],
              ["MRR vs monthly revenue", "MRR is what active subscriptions should bring in per month; monthly revenue is what was actually collected, after refunds."],
            ]}
          />
          <Note label="Need help?">
            Use Verify Transaction to look up a single payment by its reference, or All Transactions to see every payment behind a figure, with its refund. If something still
            doesn't add up, contact Recurra support with the payment reference.
          </Note>
        </Section>
      </Page>
    </Document>
  );
}
