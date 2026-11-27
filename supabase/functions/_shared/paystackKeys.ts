// The only place Paystack secret keys are read or written.
//
// Secret keys are stored encrypted in Supabase Vault and can only be read through
// service-role database functions, so they never reach a browser. Nothing here
// returns a key in a response; callers use it to talk to Paystack, then drop it.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const adminClient = () =>
  createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Recurra's own key, from function secrets. Used by organisations without their own. */
export const platformPaystackSecret = (): string | null => Deno.env.get("PAYSTACK_SECRET_KEY") ?? null;

/** The organisation's own secret key, or null when it uses Recurra's */
export async function getOrgPaystackSecret(orgId: string | null | undefined): Promise<string | null> {
  if (!orgId) return null;
  const { data, error } = await adminClient().rpc("get_org_paystack_secret", { p_org_id: orgId });
  if (error) {
    console.error("Could not read Paystack key for org", orgId, error.message);
    throw new Error("Could not load payment settings");
  }
  return (data as string | null) || null;
}

/** The key to call Paystack with for this organisation: its own, else Recurra's */
export async function resolvePaystackSecret(orgId: string | null | undefined): Promise<string | null> {
  return (await getOrgPaystackSecret(orgId)) || platformPaystackSecret();
}

export class PaymentsNotEnabledError extends Error {
  readonly code: string = "payments_not_enabled";
  constructor() {
    super("This organisation can't accept payments yet. It needs its own Paystack keys or Recurra's platform key.");
  }
}

/** The organisation's processing cap has been reached; payments are paused */
export class ProcessingCapError extends PaymentsNotEnabledError {
  readonly code = "processing_cap_reached";
  constructor(message = "Payments are paused: this organisation has reached its processing cap.") {
    super();
    this.message = message;
  }
}

/** How much of the organisation's cap is used. cap is null when there's no cap. */
export async function getProcessingAllowance(orgId: string) {
  const admin = adminClient();
  const [{ data: org, error }, { data: processed, error: volumeError }] = await Promise.all([
    admin.from("organizations").select("processing_cap").eq("id", orgId).maybeSingle(),
    admin.rpc("org_processed_volume", { p_org_id: orgId }),
  ]);
  if (error || volumeError) throw new Error("Could not load payment settings");
  const cap = org?.processing_cap == null ? null : Number(org.processing_cap);
  const used = Number(processed ?? 0);
  return { cap, processed: used, remaining: cap == null ? null : Math.max(0, cap - used) };
}

/**
 * The key for anything that moves money (initialising payments, charging cards,
 * creating plans). Own key first; Recurra's only when an admin assigned it.
 * Throws PaymentsNotEnabledError when neither applies, and ProcessingCapError
 * when the cap is reached or this payment (amount, in Naira) would go over it.
 */
export async function resolveCollectionSecret(orgId: string | null | undefined, amountNaira = 0): Promise<string> {
  if (!orgId) throw new PaymentsNotEnabledError();

  const { cap, remaining } = await getProcessingAllowance(orgId);
  if (cap != null && remaining != null) {
    if (remaining <= 0) throw new ProcessingCapError();
    if (amountNaira > remaining) {
      throw new ProcessingCapError("This payment would take the organisation over its processing cap, so it can't go through.");
    }
  }

  const own = await getOrgPaystackSecret(orgId);
  if (own) return own;
  const { data, error } = await adminClient().from("organizations").select("uses_platform_key").eq("id", orgId).maybeSingle();
  if (error) throw new Error("Could not load payment settings");
  const platform = platformPaystackSecret();
  if (!data?.uses_platform_key || !platform) throw new PaymentsNotEnabledError();
  return platform;
}

/** Every organisation that has its own key, for platform-wide jobs */
export async function listOrgPaystackSecrets(): Promise<Map<string, string>> {
  const { data, error } = await adminClient().rpc("list_org_paystack_secrets");
  if (error) {
    console.error("Could not list Paystack keys", error.message);
    throw new Error("Could not load payment settings");
  }
  return new Map(((data as { org_id: string; secret: string }[]) || []).filter((r) => r.secret).map((r) => [r.org_id, r.secret]));
}

const SECRET_PATTERN = /^sk_(live|test)_[A-Za-z0-9]{20,}$/;
const PUBLIC_PATTERN = /^pk_(live|test)_[A-Za-z0-9]{20,}$/;

export class PaystackKeyError extends Error {}

/**
 * Checks a key pair is well formed, from the same mode, and accepted by Paystack,
 * then stores it. The secret goes straight to Vault; only its last 4 characters are
 * kept anywhere readable.
 */
export async function saveOrgPaystackKeys(opts: {
  orgId: string;
  publicKey: string;
  secretKey: string;
  actorId: string | null;
  managedByRecurra: boolean;
}) {
  const publicKey = opts.publicKey.trim();
  const secretKey = opts.secretKey.trim();

  if (!SECRET_PATTERN.test(secretKey)) throw new PaystackKeyError("That doesn't look like a Paystack secret key (sk_live_… or sk_test_…).");
  if (!PUBLIC_PATTERN.test(publicKey)) throw new PaystackKeyError("That doesn't look like a Paystack public key (pk_live_… or pk_test_…).");
  if (secretKey.split("_")[1] !== publicKey.split("_")[1]) throw new PaystackKeyError("The keys are from different modes. Use both live keys or both test keys.");

  // Ask Paystack whether the secret key works before saving it
  const check = await fetch("https://api.paystack.co/transaction?perPage=1", {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  if (check.status === 401) throw new PaystackKeyError("Paystack rejected this secret key. Copy it again from Settings → API Keys on Paystack.");
  if (!check.ok) throw new Error(`Paystack couldn't be reached to check the key (${check.status}). Try again.`);

  const admin = adminClient();
  const { error: secretError } = await admin.rpc("set_org_paystack_secret", {
    p_org_id: opts.orgId,
    p_secret: secretKey,
    p_actor: opts.actorId,
  });
  if (secretError) throw new Error(`Could not save the key: ${secretError.message}`);

  const { error: orgError } = await admin
    .from("organizations")
    .update({
      paystack_public_key: publicKey,
      recurra_keys_managed: opts.managedByRecurra,
      // Own keys replace the platform key
      uses_platform_key: false,
      recurra_handling_request: false,
    })
    .eq("id", opts.orgId);
  if (orgError) throw new Error(`Could not save the key: ${orgError.message}`);

  return { last4: secretKey.slice(-4), mode: secretKey.split("_")[1] as "live" | "test" };
}

/** Removes the organisation's own keys. It can't take payments until it gets new ones or the platform key. */
export async function removeOrgPaystackKeys(orgId: string, actorId: string | null) {
  const admin = adminClient();
  const { error } = await admin.rpc("set_org_paystack_secret", { p_org_id: orgId, p_secret: "", p_actor: actorId });
  if (error) throw new Error(`Could not remove the key: ${error.message}`);
  const { error: orgError } = await admin
    .from("organizations")
    .update({ paystack_public_key: null, recurra_keys_managed: false })
    .eq("id", orgId);
  if (orgError) throw new Error(`Could not remove the key: ${orgError.message}`);
}

/** Lets the organisation take payments through Recurra's platform key. Removes any keys of its own. */
export async function assignPlatformKey(orgId: string, actorId: string | null) {
  if (!platformPaystackSecret()) throw new PaystackKeyError("The platform key isn't configured (PAYSTACK_SECRET_KEY is missing from function secrets).");
  const admin = adminClient();
  const { error } = await admin.rpc("set_org_paystack_secret", { p_org_id: orgId, p_secret: "", p_actor: actorId });
  if (error) throw new Error(`Could not assign the platform key: ${error.message}`);
  const { error: orgError } = await admin
    .from("organizations")
    .update({ paystack_public_key: null, uses_platform_key: true, recurra_keys_managed: true, recurra_handling_request: false })
    .eq("id", orgId);
  if (orgError) throw new Error(`Could not assign the platform key: ${orgError.message}`);
}

/**
 * Takes the platform key away. Keys Recurra set for the organisation go too;
 * keys the organisation added itself are left alone.
 * Returns whether the organisation can still take payments.
 */
export async function revokePlatformKey(orgId: string, actorId: string | null) {
  const admin = adminClient();
  const { data: org, error: readError } = await admin
    .from("organizations")
    .select("paystack_connected, recurra_keys_managed")
    .eq("id", orgId)
    .maybeSingle();
  if (readError || !org) throw new Error("Organisation not found");

  if (org.recurra_keys_managed && org.paystack_connected) {
    const { error } = await admin.rpc("set_org_paystack_secret", { p_org_id: orgId, p_secret: "", p_actor: actorId });
    if (error) throw new Error(`Could not revoke the key: ${error.message}`);
  }
  const ownKeysRemain = org.paystack_connected && !org.recurra_keys_managed;
  const { error: orgError } = await admin
    .from("organizations")
    .update({
      uses_platform_key: false,
      recurra_keys_managed: false,
      recurra_handling_request: false,
      ...(ownKeysRemain ? {} : { paystack_public_key: null }),
    })
    .eq("id", orgId);
  if (orgError) throw new Error(`Could not revoke the key: ${orgError.message}`);
  return { stillAcceptingPayments: ownKeysRemain };
}

/** Never log or return a key; this is what goes in audit logs */
export const maskKey = (key: string | null | undefined) => (key ? `${key.slice(0, 8)}…${key.slice(-4)}` : null);
