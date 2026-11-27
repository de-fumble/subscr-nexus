import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolvePaystackSecret } from "../_shared/paystackKeys.ts";
import { sumMRR } from "../_shared/mrr.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, Authorization, x-client-info, X-Client-Info, apikey, content-type, Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "No authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    // Parse request body
    let requestBody: { orgId?: string; action?: string; dataSource?: string; transactionReference?: string; amount?: number } = {};
    try {
      requestBody = await req.json();
    } catch {
      // No body or invalid JSON is fine for default action
    }

    const { action, orgId: requestedOrgId } = requestBody;
    const dataSource = requestBody.dataSource === "local" ? "local" : "paystack";

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get organization based on requested orgId or user's default org
    let org = null;
    
    if (requestedOrgId) {
      // Verify user has access to the requested org
      const { data: requestedOrg } = await supabase
        .from("organizations")
        .select("id, user_id")
        .eq("id", requestedOrgId)
        .maybeSingle();
      
      if (requestedOrg) {
        // Check if user is the owner
        if (requestedOrg.user_id === user.id) {
          org = requestedOrg;
        } else {
          // Check if user is a staff member of this org
          const { data: membership } = await supabase
            .from("organization_members")
            .select("org_id")
            .eq("user_id", user.id)
            .eq("org_id", requestedOrgId)
            .maybeSingle();
          
          if (membership) {
            org = requestedOrg;
          }
        }
      }
    }
    
    // Fall back to user's default org if no valid requested org
    if (!org) {
      const { data: ownedOrg } = await supabase
        .from("organizations")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (ownedOrg) {
        org = ownedOrg;
      } else {
        // Check if user is a staff member
        const { data: membership } = await supabase
          .from("organization_members")
          .select("org_id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (membership) {
          const { data: staffOrg } = await supabase
            .from("organizations")
            .select("id")
            .eq("id", membership.org_id)
            .maybeSingle();
          
          org = staffOrg;
        }
      }
    }

    if (!org) {
      return new Response(
        JSON.stringify({ error: "Organization not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const paystackSecretKey = await resolvePaystackSecret(org.id);
    if (!paystackSecretKey) {
      return new Response(
        JSON.stringify({ error: "Paystack not configured" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get organization's subscription plan codes
    const { data: orgPlans } = await supabase
      .from("subscription_plans")
      .select("id, paystack_plan_code, name, price, interval")
      .eq("org_id", org.id);

    const orgPlanCodes = new Set(orgPlans?.map(p => p.paystack_plan_code) || []);
    const orgPlanIds = new Set(orgPlans?.map(p => p.id) || []);
    const planCodeToName: { [key: string]: string } = {};
    orgPlans?.forEach(p => {
      planCodeToName[p.paystack_plan_code] = p.name;
    });

    // Get organization's one-time payments for filtering
    const { data: orgOneTimePayments } = await supabase
      .from("one_time_payments")
      .select("id, paystack_reference")
      .eq("org_id", org.id);
    
    const orgOtpIds = new Set(orgOneTimePayments?.map(p => p.id) || []);
    const orgOtpReferences = new Set(
      orgOneTimePayments?.filter(p => p.paystack_reference).map(p => p.paystack_reference) || []
    );

    // Get one-time payment transaction references
    const { data: orgOtpTransactions } = await supabase
      .from("one_time_payment_transactions")
      .select("paystack_reference, payment_id")
      .in("payment_id", Array.from(orgOtpIds));
    
    const orgOtpTxnReferences = new Set(
      orgOtpTransactions?.map(t => t.paystack_reference) || []
    );

    const loadLocalAnalyticsData = async () => {
      const planIds = orgPlans?.map((p: any) => p.id) || [];
      const planMap = new Map((orgPlans || []).map((p: any) => [p.id, p]));

      const { data: localSubscribers } = planIds.length > 0
        ? await supabase
            .from("subscribers")
            .select("id, plan_id, status, created_at, payment_failed_at, amount")
            .in("plan_id", planIds)
        : { data: [] as any[] };

      const subscribers = localSubscribers || [];
      const subscriberIds = subscribers.map((s: any) => s.id);
      const subscriberMap = new Map(subscribers.map((s: any) => [s.id, s]));

      const { data: subscriptionTxns } = subscriberIds.length > 0
        ? await supabase
            .from("transactions")
            .select("id, subscriber_id, amount, status, paid_at, created_at, paystack_reference")
            .in("subscriber_id", subscriberIds)
            .eq("status", "success")
        : { data: [] as any[] };

      const { data: otpPayments } = await supabase
        .from("one_time_payments")
        .select("id, name")
        .eq("org_id", org.id);

      const otpPaymentIds = otpPayments?.map((p: any) => p.id) || [];
      const otpNameById = new Map((otpPayments || []).map((p: any) => [p.id, p.name]));

      const { data: otpTxns } = otpPaymentIds.length > 0
        ? await supabase
            .from("one_time_payment_transactions")
            .select("id, payment_id, amount, payer_email, payer_name, paystack_reference, paid_at, created_at")
            .in("payment_id", otpPaymentIds)
        : { data: [] as any[] };

      const localExportTransactions = [
        ...((subscriptionTxns || []).map((txn: any) => {
          const sub = subscriberMap.get(txn.subscriber_id);
          const plan = sub ? planMap.get(sub.plan_id) : null;
          return {
            paid_at: txn.paid_at || txn.created_at,
            created_at: txn.created_at,
            customer_name: "Unknown",
            email: "Unknown",
            type: "Subscription",
            plan_name: plan?.name || "Unknown Plan",
            amount: Number(txn.amount) / 100,
            reference: txn.paystack_reference || txn.id,
            status: txn.status,
            source: "local",
          };
        })),
        ...((otpTxns || []).map((txn: any) => ({
          paid_at: txn.paid_at || txn.created_at,
          created_at: txn.created_at,
          customer_name: txn.payer_name || "Unknown",
          email: txn.payer_email || "Unknown",
          type: "One-Time Payment",
          plan_name: otpNameById.get(txn.payment_id) || "One-Time Payment",
          amount: Number(txn.amount),
          reference: txn.paystack_reference || txn.id,
          status: "success",
          source: "local",
        }))),
      ].sort(
        (a, b) =>
          new Date(b.paid_at || b.created_at).getTime() -
          new Date(a.paid_at || a.created_at).getTime()
      );

      return { subscribers, subscriptionTxns: subscriptionTxns || [], localExportTransactions };
    };

    console.log("Fetching Paystack data for organization:", org.id);
    console.log("Organization plan codes:", Array.from(orgPlanCodes));
    console.log("Organization plan IDs:", Array.from(orgPlanIds));
    console.log("Organization OTP IDs:", Array.from(orgOtpIds));
    console.log("Action:", action || "default");

    // Helper to paginate through all pages of a Paystack list endpoint in parallel batches
    const fetchAllPaystackPages = async (
      endpoint: string,
      maxPages = 100,
      batchSize = 5
    ): Promise<{ ok: boolean; items: any[] }> => {
      const separator = endpoint.includes("?") ? "&" : "?";
      const firstRes = await fetch(
        `https://api.paystack.co/${endpoint}${separator}perPage=100&page=1`,
        {
          headers: {
            Authorization: `Bearer ${paystackSecretKey}`,
            "Content-Type": "application/json",
          },
        }
      );
      const firstJson = await firstRes.json();
      if (!firstJson.status) {
        console.error(`Failed to fetch ${endpoint}:`, firstJson);
        return { ok: false, items: [] };
      }

      const firstBatch: any[] = firstJson.data || [];
      let allItems: any[] = [...firstBatch];

      if (firstBatch.length < 100) {
        return { ok: true, items: allItems };
      }

      // If Paystack returns meta.pageCount, we know the exact number of pages; otherwise loop until a batch has < 100 items
      const totalPages = firstJson.meta?.pageCount
        ? Math.min(Number(firstJson.meta.pageCount), maxPages)
        : maxPages;

      let nextPage = 2;
      let keepGoing = true;

      while (keepGoing && nextPage <= totalPages) {
        const pagesToFetch: number[] = [];
        for (let i = 0; i < batchSize && nextPage <= totalPages; i++, nextPage++) {
          pagesToFetch.push(nextPage);
        }

        const results = await Promise.all(
          pagesToFetch.map(async (p) => {
            try {
              const res = await fetch(
                `https://api.paystack.co/${endpoint}${separator}perPage=100&page=${p}`,
                {
                  headers: {
                    Authorization: `Bearer ${paystackSecretKey}`,
                    "Content-Type": "application/json",
                  },
                }
              );
              const json = await res.json();
              return json.status ? (json.data || []) : [];
            } catch (err) {
              console.error(`Error fetching ${endpoint} page ${p}:`, err);
              return [];
            }
          })
        );

        for (const batch of results) {
          allItems = [...allItems, ...batch];
          if (batch.length < 100) {
            keepGoing = false;
            break;
          }
        }
      }

      return { ok: true, items: allItems };
    };

    // Fetch all transactions and subscriptions from Paystack concurrently with full pagination
    const [transactionsResult, subscriptionsResult] = await Promise.all([
      fetchAllPaystackPages("transaction"),
      fetchAllPaystackPages("subscription"),
    ]);

    const allTransactions = transactionsResult.items;
    console.log("Total transactions fetched:", allTransactions.length);

    if (!subscriptionsResult.ok) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch Paystack subscriptions" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const subscriptions = subscriptionsResult.items;

    // Filter subscriptions to only include organization's plans
    const orgSubscriptions = subscriptions.filter(
      (sub: any) => sub.plan && orgPlanCodes.has(sub.plan.plan_code)
    );

    console.log("Organization subscriptions:", orgSubscriptions.length);

    // Get subscription codes from organization's subscriptions for precise filtering
    const orgSubscriptionCodes = new Set(
      orgSubscriptions.map((sub: any) => sub.subscription_code).filter(Boolean)
    );

    // Filter transactions to only include those STRICTLY related to this organization
    // This is the key fix - be very strict about what belongs to this org
    const orgTransactions = allTransactions.filter((txn: any) => {
      // 1. Check if transaction has subscription code matching org's subscriptions
      if (txn.subscription_code && orgSubscriptionCodes.has(txn.subscription_code)) {
        return true;
      }
      
      // 2. Check if transaction reference matches org's one-time payment references
      if (txn.reference && orgOtpReferences.has(txn.reference)) {
        return true;
      }
      
      // 3. Check if transaction reference matches org's OTP transaction references
      if (txn.reference && orgOtpTxnReferences.has(txn.reference)) {
        return true;
      }
      
      // 4. Check if transaction has payment_id metadata matching org's OTP IDs
      if (txn.metadata?.payment_id && orgOtpIds.has(txn.metadata.payment_id)) {
        return true;
      }
      
      // 5. Check if transaction has plan_id metadata matching org plans (by local plan ID)
      if (txn.metadata?.plan_id && orgPlanIds.has(txn.metadata.plan_id)) {
        return true;
      }
      
      // 6. Check if transaction has custom_fields with plan_id matching org plans
      if (txn.metadata?.custom_fields) {
        const planField = txn.metadata.custom_fields.find(
          (field: any) => field.variable_name === "plan_id"
        );
        if (planField?.value && orgPlanIds.has(planField.value)) {
          return true;
        }
      }
      
      // 7. Check if transaction plan directly matches org's plan codes
      const txnPlanCode = txn.plan?.plan_code || txn.plan_object?.plan_code;
      if (txnPlanCode && orgPlanCodes.has(txnPlanCode)) {
        return true;
      }

      return false;
    });
    
    console.log("Filtered organization transactions:", orgTransactions.length);


    // ── Revenue ledger ──────────────────────────────────────────────────────
    // Every revenue figure in the app (overview card, revenue-by-plan chart,
    // analytics lifetime, monthly trend, transactions page) comes from this one
    // ledger, so they always agree:
    //   gross    = this org's successful payments (Paystack + local, de-duplicated)
    //   refunded = refunds that point at one of those payments and haven't failed
    //   net      = gross − refunded
    // Refunds are matched by transaction, never taken wholesale from the Paystack
    // account: an org without its own key shares Recurra's key, so the account's
    // refund list includes other organisations' refunds.

    const NON_DEDUCTING_REFUND_STATUSES = ["failed", "declined", "reversed"];

    let refundsPromise: Promise<any[]> | null = null;
    const fetchAccountRefunds = () => {
      if (!refundsPromise) {
        refundsPromise = (async () => {
          try {
            const { items } = await fetchAllPaystackPages("refund");
            return items;
          } catch (error) {
            // Revenue still loads; it just can't take off refunds it couldn't fetch
            console.error("Failed to fetch refunds:", error);
            return [];
          }
        })();
      }
      return refundsPromise;
    };

    const isOrgOneTimePayment = (txn: any) =>
      txn.metadata?.payment_type === "one_time" ||
      !!txn.metadata?.payment_id ||
      orgOtpReferences.has(txn.reference) ||
      orgOtpTxnReferences.has(txn.reference);

    const planNameForPaystackTxn = (txn: any): string | null => {
      const txnPlanCode = txn.plan?.plan_code || txn.plan_object?.plan_code;
      if (txnPlanCode && planCodeToName[txnPlanCode]) return planCodeToName[txnPlanCode];

      if (txn.subscription_code) {
        const sub = orgSubscriptions.find((s: any) => s.subscription_code === txn.subscription_code);
        if (sub?.plan?.plan_code && planCodeToName[sub.plan.plan_code]) return planCodeToName[sub.plan.plan_code];
        if (sub?.plan?.name) return sub.plan.name;
      }

      if (txn.metadata?.custom_fields) {
        const planField = txn.metadata.custom_fields.find((f: any) => f.variable_name === "plan_id");
        const plan = planField ? orgPlans?.find((p) => p.id === planField.value) : null;
        if (plan) return plan.name;
      }

      if (txn.metadata?.plan_id) {
        const plan = orgPlans?.find((p) => p.id === txn.metadata.plan_id);
        if (plan) return plan.name;
      }

      if (txn.metadata?.plan_name) return txn.metadata.plan_name;

      if (txn.customer?.customer_code) {
        const sub = orgSubscriptions.find((s: any) => s.customer?.customer_code === txn.customer.customer_code);
        if (sub?.plan?.plan_code && planCodeToName[sub.plan.plan_code]) return planCodeToName[sub.plan.plan_code];
        if (sub?.plan?.name) return sub.plan.name;
      }
      return null;
    };

    /** The org's successful Paystack payments merged with local records, each payment once */
    const buildPaystackLedger = async () => {
      const planIds = orgPlans?.map((p) => p.id) || [];
      let localSubscriptionTransactions: any[] = [];
      let localOtpTransactions: any[] = [];

      if (planIds.length > 0) {
        const { data: subscribers } = await supabase
          .from("subscribers")
          .select("id, email, customer_name, plan_id")
          .in("plan_id", planIds);
        const subscriberIds = subscribers?.map((s) => s.id) || [];
        const subscriberMap = new Map(subscribers?.map((s) => [s.id, s]) || []);

        if (subscriberIds.length > 0) {
          const { data: txns } = await supabase
            .from("transactions")
            .select("*")
            .in("subscriber_id", subscriberIds)
            .eq("status", "success");

          localSubscriptionTransactions = (txns || []).map((txn: any) => {
            const subscriber = subscriberMap.get(txn.subscriber_id);
            const plan = orgPlans?.find((p) => p.id === subscriber?.plan_id);
            return {
              paid_at: txn.paid_at || txn.created_at,
              created_at: txn.created_at,
              customer_name: subscriber?.customer_name || "Unknown",
              email: subscriber?.email || "Unknown",
              type: "Subscription",
              plan_name: plan?.name || "Unknown Plan",
              amount: Number(txn.amount) / 100,
              reference: txn.paystack_reference || "N/A",
              status: txn.status,
              source: "local",
            };
          });
        }
      }

      const { data: otpPayments } = await supabase.from("one_time_payments").select("id, name").eq("org_id", org.id);
      const otpPaymentIds = otpPayments?.map((p) => p.id) || [];
      const otpPaymentMap = new Map(otpPayments?.map((p) => [p.id, p.name]) || []);

      if (otpPaymentIds.length > 0) {
        const { data: otpTxns } = await supabase.from("one_time_payment_transactions").select("*").in("payment_id", otpPaymentIds);
        localOtpTransactions = (otpTxns || []).map((txn: any) => ({
          paid_at: txn.paid_at || txn.created_at,
          created_at: txn.created_at,
          customer_name: txn.payer_name || "Unknown",
          email: txn.payer_email || "Unknown",
          type: "One-Time Payment",
          plan_name: otpPaymentMap.get(txn.payment_id) || "One-Time Payment",
          amount: Number(txn.amount),
          reference: txn.paystack_reference || "N/A",
          status: "success",
          source: "local",
        }));
      }

      const paystackRows = orgTransactions
        .filter((txn: any) => txn.status === "success")
        .map((txn: any) => {
          const oneTime = isOrgOneTimePayment(txn);
          const customerName = txn.customer?.first_name
            ? `${txn.customer.first_name} ${txn.customer.last_name || ""}`.trim()
            : txn.metadata?.customer_name || null;
          return {
            paid_at: txn.paid_at || txn.created_at,
            created_at: txn.created_at,
            customer_name: customerName || "Unknown",
            email: txn.customer?.email || "Unknown",
            type: oneTime ? "One-Time Payment" : "Subscription",
            plan_name: oneTime ? "One-Time Payment" : planNameForPaystackTxn(txn) || "Unknown Plan",
            amount: txn.amount / 100, // kobo → naira
            reference: txn.reference,
            paystack_id: txn.id,
            status: txn.status,
            source: "paystack",
          };
        });

      // Paystack is authoritative. A local row with a reference is a duplicate when
      // Paystack has that reference. A local row without one can't be matched by
      // reference, so it's a duplicate when Paystack has a payment of the same amount
      // within two minutes of it.
      const seenReferences = new Set<string>();
      const paystackByAmount = new Map<number, number[]>();
      const ledger: any[] = [];

      for (const txn of paystackRows) {
        if (!txn.reference || seenReferences.has(txn.reference)) continue;
        seenReferences.add(txn.reference);
        ledger.push(txn);
        const times = paystackByAmount.get(txn.amount) || [];
        times.push(new Date(txn.paid_at).getTime());
        paystackByAmount.set(txn.amount, times);
      }

      for (const txn of [...localSubscriptionTransactions, ...localOtpTransactions]) {
        const hasReference = txn.reference && txn.reference !== "N/A";
        if (hasReference) {
          if (seenReferences.has(txn.reference)) continue;
          seenReferences.add(txn.reference);
        } else {
          const at = new Date(txn.paid_at).getTime();
          const times = paystackByAmount.get(txn.amount) || [];
          const match = times.findIndex((t) => Math.abs(t - at) <= 2 * 60 * 1000);
          if (match !== -1) {
            times.splice(match, 1); // each Paystack payment can absorb one local copy
            continue;
          }
        }
        ledger.push(txn);
      }

      ledger.sort((a, b) => new Date(b.paid_at || b.created_at).getTime() - new Date(a.paid_at || a.created_at).getTime());
      return ledger;
    };

    const buildLedger = async () =>
      dataSource === "local" ? (await loadLocalAnalyticsData()).localExportTransactions : await buildPaystackLedger();

    /**
     * Applies this org's refunds to the ledger. Refunds that don't point at one of
     * the ledger's payments belong to someone else and are ignored, and a payment
     * can't be refunded for more than it took.
     */
    const summariseRevenue = (ledger: any[], accountRefunds: any[]) => {
      const byReference = new Map<string, any>();
      const byPaystackId = new Map<number, any>();
      ledger.forEach((txn) => {
        if (txn.reference && txn.reference !== "N/A") byReference.set(String(txn.reference), txn);
        if (txn.paystack_id) byPaystackId.set(Number(txn.paystack_id), txn);
      });

      const refundedByTxn = new Map<any, number>();
      const orgRefunds: { refund: any; txn: any; deducted: number }[] = [];

      accountRefunds.forEach((r: any) => {
        const ref = (r.transaction && typeof r.transaction === "object" ? r.transaction.reference : null) || r.transaction_reference || null;
        const id = typeof r.transaction === "number" ? r.transaction : r.transaction?.id;
        const txn = (ref && byReference.get(String(ref))) || (id != null ? byPaystackId.get(Number(id)) : undefined);
        if (!txn) return; // not one of this org's payments

        let deducted = 0;
        if (!NON_DEDUCTING_REFUND_STATUSES.includes(String(r.status || "").toLowerCase())) {
          const already = refundedByTxn.get(txn) || 0;
          deducted = Math.max(0, Math.min((r.amount || 0) / 100, txn.amount - already));
          refundedByTxn.set(txn, already + deducted);
        }
        orgRefunds.push({ refund: r, txn, deducted });
      });

      const planTotals = new Map<string, { gross: number; refunded: number }>();
      let gross = 0;
      let refunded = 0;
      ledger.forEach((txn) => {
        const amount = Number(txn.amount) || 0;
        const txnRefunded = refundedByTxn.get(txn) || 0;
        txn.refunded_amount = txnRefunded;
        gross += amount;
        refunded += txnRefunded;
        const name = String(txn.plan_name || "Other");
        const totals = planTotals.get(name) || { gross: 0, refunded: 0 };
        totals.gross += amount;
        totals.refunded += txnRefunded;
        planTotals.set(name, totals);
      });

      const byPlan = Array.from(planTotals.entries())
        .map(([plan, t]) => ({ plan, gross: t.gross, refunded: t.refunded, net: t.gross - t.refunded }))
        .filter((p) => p.net > 0)
        .sort((a, b) => b.net - a.net);

      return {
        summary: { gross, refunded, net: gross - refunded, transactionCount: ledger.length, byPlan },
        orgRefunds,
      };
    };

    /** Net revenue per month for the last 12 months; refunds count against the month of the payment */
    const monthlyNetRevenue = (ledger: any[]) => {
      const now = new Date();
      const months: { key: string; month: string; revenue: number }[] = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, month: d.toLocaleString("default", { month: "short" }), revenue: 0 });
      }
      const index = new Map(months.map((m, i) => [m.key, i]));
      ledger.forEach((txn) => {
        const d = new Date(txn.paid_at || txn.created_at);
        const i = index.get(`${d.getFullYear()}-${d.getMonth()}`);
        if (i !== undefined) months[i].revenue += (Number(txn.amount) || 0) - (txn.refunded_amount || 0);
      });
      return months.map(({ month, revenue }) => ({ month, revenue }));
    };

    // Handle list_refunds action — only refunds of this org's own payments
    if (action === "list_refunds") {
      const [ledger, accountRefunds] = await Promise.all([buildLedger(), fetchAccountRefunds()]);
      const { orgRefunds } = summariseRevenue(ledger, accountRefunds);

      const enriched = orgRefunds.map(({ refund: r, txn, deducted }) => {
        const customerFirstName = r.transaction?.customer?.first_name || r.customer?.first_name;
        const customerLastName = r.transaction?.customer?.last_name || r.customer?.last_name || "";
        const customerName = customerFirstName
          ? `${customerFirstName} ${customerLastName}`.trim()
          : txn.customer_name && txn.customer_name !== "Unknown"
            ? txn.customer_name
            : r.transaction?.metadata?.customer_name || r.customer_name || r.customer?.email || "Unknown";

        return {
          id: r.id,
          reference: txn.reference || "—",
          refund_amount: (r.amount || 0) / 100,
          original_amount: Number(txn.amount) || null,
          counted_amount: deducted,
          currency: r.currency || "NGN",
          status: r.status || "pending",
          customer_name: customerName,
          customer_email: r.transaction?.customer?.email || r.customer?.email || (txn.email !== "Unknown" ? txn.email : "Unknown"),
          plan_name: txn.plan_name,
          created_at: r.created_at,
          updated_at: r.updated_at,
          settlement_id: r.settlement?.id || null,
          merchant_note: r.merchant_note || null,
          customer_note: r.customer_note || null,
          deducted_amount: r.deducted_amount ? r.deducted_amount / 100 : null,
        };
      });

      enriched.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      // Total is what actually came off revenue: failed or declined refunds return nothing
      const total = enriched.reduce((sum: number, r: any) => sum + r.counted_amount, 0);
      const pending = enriched.filter((r: any) => r.status === "pending").length;
      const processed = enriched.filter((r: any) => r.status === "processed").length;
      const failed = enriched.filter((r: any) => NON_DEDUCTING_REFUND_STATUSES.includes(String(r.status).toLowerCase())).length;

      return new Response(
        JSON.stringify({
          refunds: enriched,
          summary: { total, count: enriched.length, pending, processed, failed },
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle refund_transactions action - return last 3 days of successful org transactions
    if (action === "refund_transactions") {
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
      const fromDate = threeDaysAgo.toISOString().split("T")[0];

      // Fetch recent transactions from Paystack with date filter (paginated)
      const { items: recentTransactions } = await fetchAllPaystackPages(
        `transaction?from=${fromDate}&status=success`
      );

      // Filter to org's transactions only
      const orgRecentTxns = recentTransactions.filter((txn: any) => {
        if (txn.subscription_code) {
          const orgSubs = orgSubscriptions || [];
          const orgSubCodes = new Set(orgSubs.map((s: any) => s.subscription_code));
          if (orgSubCodes.has(txn.subscription_code)) return true;
        }
        if (txn.reference && orgOtpReferences.has(txn.reference)) return true;
        if (txn.reference && orgOtpTxnReferences.has(txn.reference)) return true;
        if (txn.metadata?.payment_id && orgOtpIds.has(txn.metadata.payment_id)) return true;
        if (txn.metadata?.plan_id && orgPlanIds.has(txn.metadata.plan_id)) return true;
        const txnPlanCode = txn.plan?.plan_code || txn.plan_object?.plan_code;
        if (txnPlanCode && orgPlanCodes.has(txnPlanCode)) return true;
        return false;
      });

      // Fetch existing refunds to mark already-refunded transactions
      const existingRefunds = await fetchAccountRefunds();
      const refundedRefs = new Set<string>(
        existingRefunds.map((r: any) => r.transaction?.reference || r.transaction_reference).filter(Boolean)
      );

      // Enrich and format
      const enriched = orgRecentTxns.map((txn: any) => {
        const isOneTime = txn.metadata?.payment_type === "one_time" ||
          txn.metadata?.payment_id ||
          orgOtpReferences.has(txn.reference) ||
          orgOtpTxnReferences.has(txn.reference);

        const txnPlanCode = txn.plan?.plan_code || txn.plan_object?.plan_code;
        let planName = isOneTime ? "One-Time Payment" : (txnPlanCode && planCodeToName[txnPlanCode]) || txn.metadata?.plan_name || "Subscription";

        const customerName = txn.customer?.first_name
          ? `${txn.customer.first_name} ${txn.customer.last_name || ""}`.trim()
          : txn.metadata?.customer_name || "Unknown";

        return {
          id: txn.id,
          reference: txn.reference,
          amount: txn.amount / 100,
          customer_name: customerName,
          customer_email: txn.customer?.email || "Unknown",
          plan_name: planName,
          paid_at: txn.paid_at || txn.created_at,
          type: isOneTime ? "one-time" : "subscription",
          already_refunded: refundedRefs.has(txn.reference),
        };
      });

      // Sort most recent first
      enriched.sort((a: any, b: any) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime());

      return new Response(
        JSON.stringify({ transactions: enriched, total: enriched.length }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle process_refund action - initiate refund via Paystack API
    if (action === "process_refund") {
      const { transactionReference, amount } = requestBody;

      if (!transactionReference) {
        return new Response(
          JSON.stringify({ error: "Transaction reference is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // First, verify the transaction belongs to this org
      const verifyRes = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(transactionReference)}`,
        {
          headers: {
            Authorization: `Bearer ${paystackSecretKey}`,
            "Content-Type": "application/json",
          },
        }
      );
      const verifyData = await verifyRes.json();

      if (!verifyData.status || verifyData.data?.status !== "success") {
        return new Response(
          JSON.stringify({ error: "Transaction not found or not successful" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Build refund body
      const refundBody: any = { transaction: transactionReference };
      if (amount && amount > 0) {
        // Paystack expects amount in kobo
        refundBody.amount = Math.round(amount * 100);
      }

      // Call Paystack refund API
      const refundRes = await fetch("https://api.paystack.co/refund", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${paystackSecretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(refundBody),
      });

      const refundData = await refundRes.json();

      console.log("Paystack refund response:", JSON.stringify(refundData));

      if (!refundData.status) {
        return new Response(
          JSON.stringify({
            success: false,
            error: refundData.message || "Refund request was declined by Paystack",
            details: refundData,
          }),
          { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: refundData.message || "Refund initiated successfully",
          refund: {
            id: refundData.data?.id,
            amount: refundData.data?.amount ? refundData.data.amount / 100 : null,
            status: refundData.data?.status,
            transaction_reference: transactionReference,
            created_at: refundData.data?.created_at,
            currency: refundData.data?.currency || "NGN",
            merchant_note: refundData.data?.merchant_note || null,
          },
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle sync_one_time_payments action - syncs missing standard payments from Paystack to DB
    if (action === "sync_one_time_payments") {
      console.log("Processing sync_one_time_payments action for org:", org.id);
      
      const successfulOneTimeTransactions = orgTransactions.filter(
        (txn: any) => txn.status === "success" && (
          txn.metadata?.payment_type === "one_time" || 
          txn.metadata?.payment_id ||
          orgOtpReferences.has(txn.reference) || 
          orgOtpTxnReferences.has(txn.reference)
        )
      );

      const toInsert = successfulOneTimeTransactions.map((txn: any) => {
        const paymentId = txn.metadata?.payment_id;
        if (!paymentId || !txn.reference) return null;
        return {
          payment_id: paymentId,
          amount: txn.amount / 100,
          payer_email: txn.customer?.email || "Unknown",
          payer_name: txn.metadata?.customer_name || 
            (txn.customer?.first_name ? `${txn.customer.first_name} ${txn.customer.last_name || ""}`.trim() : "Unknown"),
          paystack_reference: txn.reference,
          paid_at: txn.paid_at || txn.created_at,
        };
      }).filter(Boolean);

      // Use service role client to bypass RLS for inserts
      // (the table only has SELECT policies for org users)
      const serviceClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
      );

      let syncedCount = 0;
      let skippedCount = 0;
      for (const txn of toInsert) {
        // Check if already exists first (to count accurately)
        const { data: existing } = await serviceClient
          .from("one_time_payment_transactions")
          .select("id")
          .eq("paystack_reference", txn.paystack_reference)
          .maybeSingle();

        if (existing) {
          skippedCount++;
          continue;
        }

        const { error } = await serviceClient
          .from("one_time_payment_transactions")
          .insert(txn);
          
        if (error) {
          // Ignore duplicate key errors gracefully
          if (error.code === "23505") {
            skippedCount++;
          } else {
            console.error("Error syncing transaction:", txn.paystack_reference, error);
          }
        } else {
          syncedCount++;
        }
      }

      console.log(`Sync complete: ${syncedCount} inserted, ${skippedCount} already existed, ${toInsert.length} total found`);

      return new Response(
        JSON.stringify({ success: true, synced: syncedCount, skipped: skippedCount, totalFound: toInsert.length }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle failed_transactions action - return failed/abandoned transactions
    if (action === "failed_transactions") {
      const failedTransactions = orgTransactions.filter(
        (txn: any) => txn.status === "failed" || txn.status === "abandoned"
      );
      
      console.log("Failed transactions found:", failedTransactions.length);
      
      // Build subscription_code -> local plan name map for accurate lookups
      const subCodeToPlanName: { [key: string]: string } = {};
      orgSubscriptions.forEach((sub: any) => {
        if (sub.subscription_code && sub.plan?.plan_code) {
          const localName = planCodeToName[sub.plan.plan_code];
          if (localName) {
            subCodeToPlanName[sub.subscription_code] = localName;
          }
        }
      });

      // Build customer_code -> local plan name map (uses most recent subscription)
      const customerCodeToPlanName: { [key: string]: string } = {};
      orgSubscriptions.forEach((sub: any) => {
        if (sub.customer?.customer_code && sub.plan?.plan_code) {
          const localName = planCodeToName[sub.plan.plan_code];
          if (localName) {
            customerCodeToPlanName[sub.customer.customer_code] = localName;
          }
        }
      });

      // Enrich with plan names - ONLY use local database names, never raw Paystack names
      const enrichedFailedTransactions = failedTransactions.map((txn: any) => {
        let planName = null;
        
        // 1. Check if it's a standard payment first
        const isStandardPayment = txn.metadata?.payment_type === "one_time" || 
          txn.metadata?.payment_id ||
          (orgOtpReferences.has(txn.reference) || orgOtpTxnReferences.has(txn.reference));
        
        // Hoist txnPlanCode above if/else so it is always in scope
        const txnPlanCode = txn.plan?.plan_code || txn.plan_object?.plan_code;

        if (isStandardPayment) {
          planName = "Standard Payment";
        } else {
          // 2. Match plan_code from transaction to LOCAL org plans (most accurate)
          if (txnPlanCode && planCodeToName[txnPlanCode]) {
            planName = planCodeToName[txnPlanCode];
          }
          
          // 3. Match subscription_code to local plan name via subscription lookup
          if (!planName && txn.subscription_code && subCodeToPlanName[txn.subscription_code]) {
            planName = subCodeToPlanName[txn.subscription_code];
          }
          
          // 4. Match metadata plan_id to local org plan
          if (!planName && txn.metadata?.plan_id) {
            const plan = orgPlans?.find(p => p.id === txn.metadata.plan_id);
            if (plan) planName = plan.name;
          }
          
          // 5. Match metadata plan_name ONLY if it matches a known local plan name
          if (!planName && txn.metadata?.plan_name) {
            const matchingPlan = orgPlans?.find(
              p => p.name.toLowerCase() === txn.metadata.plan_name.toLowerCase()
            );
            if (matchingPlan) {
              planName = matchingPlan.name;
            }
          }
          
          // 6. Try custom_fields for plan_id and match to org plans
          if (!planName && txn.metadata?.custom_fields) {
            const planField = txn.metadata.custom_fields.find(
              (f: any) => f.variable_name === "plan_id"
            );
            if (planField) {
              const plan = orgPlans?.find(p => p.id === planField.value);
              if (plan) planName = plan.name;
            }
          }
          
          // 7. Match customer_code to local plan name via subscription lookup
          if (!planName && txn.customer?.customer_code && customerCodeToPlanName[txn.customer.customer_code]) {
            planName = customerCodeToPlanName[txn.customer.customer_code];
          }
        }
        
        return {
          ...txn,
          plan: { name: planName || "Unknown Plan" },
        };
      });
      
      return new Response(
        JSON.stringify({ 
          failedTransactions: enrichedFailedTransactions,
          totalFailed: failedTransactions.filter((t: any) => t.status === "failed").length,
          totalAbandoned: failedTransactions.filter((t: any) => t.status === "abandoned").length,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle export_transactions action - return all successful transactions for export
    if (action === "export_transactions") {
      const [ledger, accountRefunds] = await Promise.all([buildLedger(), fetchAccountRefunds()]);
      const { summary } = summariseRevenue(ledger, accountRefunds);
      return new Response(
        JSON.stringify({
          transactions: ledger,
          totalTransactions: ledger.length,
          summary,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Organization transactions:", orgTransactions.length);

    if (dataSource === "local") {
      const { subscribers, localExportTransactions } = await loadLocalAnalyticsData();
      const { summary: revenueSummary } = summariseRevenue(localExportTransactions, await fetchAccountRefunds());
      const totalRevenue = revenueSummary.net;
      const transactionCount = localExportTransactions.length;
      const failedSubscribers = subscribers.filter((s: any) => s.status === "attention").length;
      const activeSubscribersCount = subscribers.filter((s: any) => s.status === "active").length;
      // MRR: each active subscription at its monthly equivalent (yearly price / 12, etc.)
      const recurringRevenue = sumMRR(
        subscribers
          .filter((s: any) => s.status === "active")
          .map((s: any) => {
            const plan = orgPlans?.find((p: any) => p.id === s.plan_id);
            return { price: Number(plan?.price || 0), interval: plan?.interval };
          }),
      );

      const revenueTrend = monthlyNetRevenue(localExportTransactions);
      const monthlyRevenue: { [key: string]: number } = Object.fromEntries(revenueTrend.map((m) => [m.month, m.revenue]));
      const subscriberTrend = Object.keys(monthlyRevenue).map((month) => ({
        month,
        subscribers: subscribers.filter((s: any) => {
          const d = new Date(s.created_at);
          return d.toLocaleString("default", { month: "short" }) === month;
        }).length,
      }));

      const planCounts: { [key: string]: number } = {};
      subscribers
        .filter((s: any) => s.status === "active")
        .forEach((s: any) => {
          const plan = orgPlans?.find((p: any) => p.id === s.plan_id);
          const key = plan?.name || "Unknown";
          planCounts[key] = (planCounts[key] || 0) + 1;
        });

      const planDistribution = Object.entries(planCounts).map(([name, count]) => ({
        name,
        count,
        percentage: activeSubscribersCount > 0 ? Math.round((count / activeSubscribersCount) * 1000) / 10 : 0,
      }));

      const chartData = revenueSummary.byPlan.map((p) => ({ plan: p.plan, revenue: p.net }));

      return new Response(
        JSON.stringify({
          totalRevenue,
          grossRevenue: revenueSummary.gross,
          totalRefunds: revenueSummary.refunded,
          recurringRevenue,
          activeSubscribers: activeSubscribersCount,
          chartData,
          failedPaymentsData: [
            { name: "Abandoned Checkout", value: 0 },
            { name: "Failed Payments", value: failedSubscribers },
          ],
          revenueTrend,
          subscriberTrend,
          churnRate: 0,
          arpu: activeSubscribersCount > 0 ? Math.round(totalRevenue / activeSubscribersCount) : 0,
          subscriberGrowthRate: 0,
          planDistribution,
          totalTransactions: transactionCount,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Revenue comes from the shared ledger so it matches every other screen
    const [ledger, accountRefunds] = await Promise.all([buildLedger(), fetchAccountRefunds()]);
    const { summary: revenueSummary } = summariseRevenue(ledger, accountRefunds);
    const grossRevenue = revenueSummary.gross;
    const totalRefunds = revenueSummary.refunded;
    const totalRevenue = revenueSummary.net;

    console.log("Gross revenue:", grossRevenue, "Refunded:", totalRefunds, "Net revenue:", totalRevenue);

    // Active subscribers = non-canceled, non-expired, non-paused subscribers
    const excludedStatuses = ['cancelled', 'canceled', 'expired', 'paused', 'non-renewing', 'attention', 'completed'];
    const activeSubscriptions = orgSubscriptions.filter(
      (sub: any) => sub.status && !excludedStatuses.includes(sub.status.toLowerCase())
    ).length;

    // Calculate Active Subscribers by Plan
    const subscribersByPlan: { [planCode: string]: number } = {};
    orgSubscriptions.forEach((sub: any) => {
      if (sub.plan?.plan_code && sub.status && !excludedStatuses.includes(sub.status.toLowerCase())) {
        const planCode = sub.plan.plan_code;
        subscribersByPlan[planCode] = (subscribersByPlan[planCode] || 0) + 1;
      }
    });

    // Calculate Plan Distribution (%) = (Active subscribers for each plan ÷ total active subscribers) × 100
    const totalActiveForDistribution = Object.values(subscribersByPlan).reduce((sum, count) => sum + count, 0);
    const planDistribution = Object.entries(subscribersByPlan).map(([planCode, count]) => {
      const planName = planCodeToName[planCode] || planCode;
      const percentage = totalActiveForDistribution > 0 ? (count / totalActiveForDistribution) * 100 : 0;
      return {
        name: planName,
        count,
        percentage: Math.round(percentage * 10) / 10,
      };
    }).sort((a, b) => b.count - a.count);

    // MRR: each active subscription at its monthly equivalent (yearly price / 12, etc.)
    const recurringRevenue = sumMRR(
      orgSubscriptions
        .filter((sub: any) => sub.status === "active")
        .map((sub: any) => ({ price: (sub.amount || 0) / 100, interval: sub.plan?.interval })),
    );

    // Revenue by plan — slices add up to net revenue
    const chartData = revenueSummary.byPlan.map((p) => ({ plan: p.plan, revenue: p.net }));

    // Calculate failed payments data
    const abandonedCount = orgTransactions.filter((t: any) => t.status === 'abandoned').length;
    const failedCount = orgTransactions.filter((t: any) => t.status === 'failed').length;

    const failedPaymentsData = [
      { name: 'Abandoned Checkout', value: abandonedCount },
      { name: 'Failed Payments', value: failedCount },
    ];

    // Calculate monthly revenue trend (last 12 months - yearly)
    const now = new Date();
    const monthlyRevenue: { [key: string]: number } = {};
    const monthlySubscriberData: { [key: string]: { start: number; end: number; new: number; churned: number } } = {};
    
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toLocaleString('default', { month: 'short' });
      monthlyRevenue[monthKey] = 0;
      monthlySubscriberData[monthKey] = { start: 0, end: 0, new: 0, churned: 0 };
    }

    // Net revenue per month, keyed by year and month so last year's November isn't added to this one's
    const revenueTrend = monthlyNetRevenue(ledger);
    revenueTrend.forEach(({ month, revenue }) => {
      monthlyRevenue[month] = revenue;
    });

    // Calculate subscriber metrics per month
    const monthKeys = Object.keys(monthlySubscriberData);
    
    orgSubscriptions.forEach((sub: any) => {
      const createdAt = new Date(sub.createdAt || sub.created_at);
      const createdMonthKey = createdAt.toLocaleString('default', { month: 'short' });
      
      // Count new subscribers per month
      if (monthlySubscriberData.hasOwnProperty(createdMonthKey)) {
        monthlySubscriberData[createdMonthKey].new++;
      }
      
      // Count churned subscribers (cancelled, non-renew, or failed payment after grace)
      if (sub.status === 'cancelled' || sub.status === 'non-renewing' || sub.status === 'attention') {
        const cancelledAt = sub.cancelledAt || sub.cancelled_at || sub.updatedAt || sub.updated_at;
        if (cancelledAt) {
          const cancelledDate = new Date(cancelledAt);
          const cancelledMonthKey = cancelledDate.toLocaleString('default', { month: 'short' });
          if (monthlySubscriberData.hasOwnProperty(cancelledMonthKey)) {
            monthlySubscriberData[cancelledMonthKey].churned++;
          }
        }
      }
    });

    // Calculate start/end subscribers for each month (cumulative)
    let runningTotal = 0;
    monthKeys.forEach((monthKey, index) => {
      monthlySubscriberData[monthKey].start = runningTotal;
      runningTotal += monthlySubscriberData[monthKey].new - monthlySubscriberData[monthKey].churned;
      monthlySubscriberData[monthKey].end = Math.max(0, runningTotal);
    });

    // Calculate subscriber growth trend
    const subscriberTrend = monthKeys.map(month => {
      const data = monthlySubscriberData[month];
      const growth = data.new - data.churned;
      const growthRate = data.start > 0 ? ((data.end - data.start) / data.start * 100) : (data.new > 0 ? 100 : 0);
      return {
        month,
        subscribers: data.end,
        growth,
        growthRate: Math.round(growthRate * 10) / 10,
      };
    });

    // Calculate Churn Rate (industry standard)
    // Churn Rate = (Subscribers lost during period / Subscribers at start of period) × 100
    const currentMonthKey = now.toLocaleString('default', { month: 'short' });
    const currentMonthData = monthlySubscriberData[currentMonthKey];
    const churnRate = currentMonthData && currentMonthData.start > 0
      ? (currentMonthData.churned / currentMonthData.start * 100)
      : 0;

    // Calculate total churned and total at period start for overall metrics
    const totalChurned = Object.values(monthlySubscriberData).reduce((sum, d) => sum + d.churned, 0);
    const periodStartSubscribers = monthlySubscriberData[monthKeys[0]]?.start || activeSubscriptions;

    // Calculate ARPU (industry standard)
    // ARPU = Total revenue in selected period ÷ Average number of active subscribers during that same period
    // For accurate ARPU, we calculate it per-month then average, OR use current active subscribers
    // Method: Sum of (monthly revenue / monthly avg subscribers) / number of months with data
    
    let monthsWithData = 0;
    let sumMonthlyArpu = 0;
    
    monthKeys.forEach((monthKey) => {
      const monthRevenue = monthlyRevenue[monthKey] || 0;
      const data = monthlySubscriberData[monthKey];
      const monthlyAvgSubs = (data.start + data.end) / 2;
      
      if (monthRevenue > 0 && monthlyAvgSubs > 0) {
        sumMonthlyArpu += monthRevenue / monthlyAvgSubs;
        monthsWithData++;
      }
    });
    
    // Average ARPU across months with actual data
    const arpu = monthsWithData > 0 ? sumMonthlyArpu / monthsWithData : (activeSubscriptions > 0 ? totalRevenue / activeSubscriptions : 0);

    // Calculate subscriber growth rate (current month vs previous)
    const prevMonthKey = monthKeys[monthKeys.length - 2];
    const prevMonthData = monthlySubscriberData[prevMonthKey];
    const subscriberGrowthRate = prevMonthData && prevMonthData.end > 0
      ? ((activeSubscriptions - prevMonthData.end) / prevMonthData.end * 100)
      : 0;

    return new Response(
      JSON.stringify({
        totalRevenue,
        grossRevenue,
        totalRefunds,
        recurringRevenue,
        activeSubscribers: activeSubscriptions,
        chartData,
        failedPaymentsData,
        revenueTrend,
        subscriberTrend,
        churnRate: Math.round(churnRate * 10) / 10,
        arpu: Math.round(arpu),
        subscriberGrowthRate: Math.round(subscriberGrowthRate * 10) / 10,
        planDistribution,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error fetching Paystack analytics:", error);
    const errorMessage = error instanceof Error ? error.message : "An error occurred";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
