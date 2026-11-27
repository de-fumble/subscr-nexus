// Lets an organisation owner connect their own Paystack keys.
//
// The browser sends the keys once over HTTPS. They're checked with Paystack and
// stored encrypted in Vault; the response only says whether it worked and the last
// 4 characters. There is no action that returns a key.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PaystackKeyError, saveOrgPaystackKeys } from "../_shared/paystackKeys.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) return json({ error: "Not signed in" }, 401);

    const userClient = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) return json({ error: "Not signed in" }, 401);

    const { action, publicKey, secretKey } = await req.json().catch(() => ({}));
    if (action !== "save") return json({ error: "Unknown action" }, 400);
    if (typeof publicKey !== "string" || typeof secretKey !== "string") return json({ error: "Both keys are required." }, 400);

    // Only the owner can change payment keys; staff and admins can't
    const { data: org } = await userClient
      .from("organizations")
      .select("id, user_id, recurra_keys_managed")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!org || org.user_id !== user.id) return json({ error: "Only the organisation owner can change payment keys." }, 403);
    if (org.recurra_keys_managed) return json({ error: "Recurra manages payments for this organisation. Contact support to change it." }, 403);

    const { last4, mode } = await saveOrgPaystackKeys({
      orgId: org.id,
      publicKey,
      secretKey,
      actorId: user.id,
      managedByRecurra: false,
    });

    await userClient.from("audit_logs").insert({
      actor_id: user.id,
      action: "update_api_keys",
      entity_type: "organization",
      entity_id: org.id,
      module: "settings",
      details: { update_type: "paystack_keys", key_last4: last4, mode },
    });

    return json({ success: true, key_last4: last4, mode });
  } catch (error) {
    if (error instanceof PaystackKeyError) return json({ error: error.message }, 400);
    console.error("manage-paystack-keys error:", error instanceof Error ? error.message : error);
    return json({ error: "Couldn't save the keys. Try again." }, 500);
  }
});
