-- Explicit platform-key assignment
--
-- Before: any organisation without its own Paystack key silently used Recurra's
-- platform key, so every organisation could create plans and take payments.
--
-- After: an organisation can take payments and create plans only when
--   * it has its own Paystack keys (paystack_connected), or
--   * a Core Panel IT admin has assigned it the platform key (uses_platform_key).
-- Admins can revoke the platform key; the organisation is then blocked again until
-- it adds its own keys or is reassigned the platform key.

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS uses_platform_key BOOLEAN NOT NULL DEFAULT false;

-- Organisations Recurra already approved for the platform key keep it
UPDATE public.organizations
   SET uses_platform_key = true
 WHERE recurra_keys_managed = true
   AND paystack_connected = false;

-- ── Status columns stay server-controlled (adds uses_platform_key) ───────
CREATE OR REPLACE FUNCTION public.protect_org_paystack_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW; -- service role, Vault accessors, migrations
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.paystack_connected := false;
    NEW.paystack_key_last4 := NULL;
    NEW.paystack_keys_updated_at := NULL;
    NEW.paystack_public_key := NULL;
    NEW.recurra_keys_managed := false;
    NEW.uses_platform_key := false;
    RETURN NEW;
  END IF;

  IF NEW.paystack_connected IS DISTINCT FROM OLD.paystack_connected
     OR NEW.paystack_key_last4 IS DISTINCT FROM OLD.paystack_key_last4
     OR NEW.paystack_keys_updated_at IS DISTINCT FROM OLD.paystack_keys_updated_at
     OR NEW.paystack_public_key IS DISTINCT FROM OLD.paystack_public_key
     OR NEW.recurra_keys_managed IS DISTINCT FROM OLD.recurra_keys_managed
     OR NEW.uses_platform_key IS DISTINCT FROM OLD.uses_platform_key THEN
    RAISE EXCEPTION 'Paystack keys can only be changed through Recurra'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- ── Readiness check ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.org_can_accept_payments(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((SELECT paystack_connected OR uses_platform_key FROM public.organizations WHERE id = p_org_id), false)
$$;

GRANT EXECUTE ON FUNCTION public.org_can_accept_payments(UUID) TO anon, authenticated, service_role;

-- ── No plans or payment links until payments are enabled ────────────────
-- Applies to every insert path (browser, edge functions), so nothing can bypass it.
CREATE OR REPLACE FUNCTION public.require_org_payments_enabled()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.org_can_accept_payments(NEW.org_id) THEN
    RAISE EXCEPTION 'Payments are not enabled for this organisation. Add your Paystack keys in Settings or request the Recurra platform key.'
      USING ERRCODE = 'P0001', HINT = 'payments_not_enabled';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.require_org_payments_enabled() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS require_org_payments_enabled ON public.subscription_plans;
CREATE TRIGGER require_org_payments_enabled
BEFORE INSERT ON public.subscription_plans
FOR EACH ROW EXECUTE FUNCTION public.require_org_payments_enabled();

DROP TRIGGER IF EXISTS require_org_payments_enabled ON public.one_time_payments;
CREATE TRIGGER require_org_payments_enabled
BEFORE INSERT ON public.one_time_payments
FOR EACH ROW EXECUTE FUNCTION public.require_org_payments_enabled();

-- ── Checkout pages can tell whether an organisation takes payments ──────
CREATE OR REPLACE VIEW public.organization_profiles AS
  SELECT id, org_name, logo_url, email, (paystack_connected OR uses_platform_key) AS accepting_payments
    FROM public.organizations;

REVOKE ALL ON public.organization_profiles FROM anon, authenticated;
GRANT SELECT ON public.organization_profiles TO anon, authenticated;
