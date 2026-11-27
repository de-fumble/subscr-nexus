import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface PaymentAccessFlags {
  paystack_connected?: boolean | null;
  uses_platform_key?: boolean | null;
  recurra_handling_request?: boolean | null;
}

/** An organisation takes payments with its own Paystack keys, or the platform key an admin assigned */
export const acceptsPayments = (org: PaymentAccessFlags | null | undefined) => !!org?.paystack_connected || !!org?.uses_platform_key;

/** Asked for the platform key and still waiting on an admin */
export const platformKeyRequested = (org: PaymentAccessFlags | null | undefined) => !!org?.recurra_handling_request && !acceptsPayments(org);

/** The database refuses plans and payment links for organisations that can't take payments */
export const isPaymentsNotEnabledError = (error: unknown) =>
  /payments are not enabled|payments_not_enabled|processing cap|processing_cap_reached/i.test(String((error as { message?: string })?.message ?? error ?? ""));

export interface PaymentAccess {
  loading: boolean;
  accepting: boolean;
  /** Has keys, but Recurra's processing cap is reached */
  capReached: boolean;
  cap: number | null;
  requested: boolean;
  /** Asks Recurra for the platform key */
  request: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function usePaymentAccess(orgId: string | null | undefined): PaymentAccess {
  const [flags, setFlags] = useState<(PaymentAccessFlags & { processing_cap?: number | null }) | null>(null);
  const [capReached, setCapReached] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!orgId) return;
    const { data } = await supabase
      .from("organizations")
      .select("paystack_connected, uses_platform_key, recurra_handling_request, processing_cap")
      .eq("id", orgId)
      .maybeSingle();
    setFlags(data ?? null);
    if (data?.processing_cap != null) {
      const { data: reached } = await supabase.rpc("org_cap_reached", { p_org_id: orgId });
      setCapReached(!!reached);
    } else {
      setCapReached(false);
    }
    setLoading(false);
  }, [orgId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const request = useCallback(async () => {
    if (!orgId) return;
    const { error } = await supabase.from("organizations").update({ recurra_handling_request: true }).eq("id", orgId);
    if (error) throw error;
    setFlags((f) => ({ ...(f ?? {}), recurra_handling_request: true }));
  }, [orgId]);

  return {
    loading: loading && !!orgId,
    accepting: acceptsPayments(flags) && !capReached,
    capReached: acceptsPayments(flags) && capReached,
    cap: flags?.processing_cap == null ? null : Number(flags.processing_cap),
    requested: platformKeyRequested(flags),
    request,
    refresh,
  };
}
