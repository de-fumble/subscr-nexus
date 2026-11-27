-- Processing cap per organisation
--
-- A Core Panel admin can set the most money (in Naira) Recurra will process for an
-- organisation. Once its successful payments reach the cap, payments pause: links
-- and checkouts stop working, card retries stop and new plans or links can't be
-- created, until an admin raises or removes the cap. NULL means no cap.
--
-- Processed volume = every successful payment Recurra has recorded for the org:
--   * subscription payments (transactions.amount, stored in kobo)
--   * payment-link and quick-checkout payments (one_time_payment_transactions.amount, Naira)
--   * older payment links paid before per-payment rows existed (one_time_payments.is_paid)
-- Refunds don't free up room under the cap.

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS processing_cap NUMERIC(14, 2),
  ADD COLUMN IF NOT EXISTS processing_cap_updated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS processing_cap_updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_processing_cap_non_negative;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_processing_cap_non_negative CHECK (processing_cap IS NULL OR processing_cap >= 0);

-- ── The cap is server-controlled, like the key columns ───────────────────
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
    NEW.processing_cap := NULL;
    NEW.processing_cap_updated_at := NULL;
    NEW.processing_cap_updated_by := NULL;
    RETURN NEW;
  END IF;

  IF NEW.paystack_connected IS DISTINCT FROM OLD.paystack_connected
     OR NEW.paystack_key_last4 IS DISTINCT FROM OLD.paystack_key_last4
     OR NEW.paystack_keys_updated_at IS DISTINCT FROM OLD.paystack_keys_updated_at
     OR NEW.paystack_public_key IS DISTINCT FROM OLD.paystack_public_key
     OR NEW.recurra_keys_managed IS DISTINCT FROM OLD.recurra_keys_managed
     OR NEW.uses_platform_key IS DISTINCT FROM OLD.uses_platform_key
     OR NEW.processing_cap IS DISTINCT FROM OLD.processing_cap
     OR NEW.processing_cap_updated_at IS DISTINCT FROM OLD.processing_cap_updated_at
     OR NEW.processing_cap_updated_by IS DISTINCT FROM OLD.processing_cap_updated_by THEN
    RAISE EXCEPTION 'Payment settings can only be changed through Recurra'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- ── Processed volume (Naira) ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.org_processed_volume(p_org_id UUID)
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    coalesce((
      SELECT sum(t.amount) / 100.0
        FROM public.transactions t
        JOIN public.subscribers s ON s.id = t.subscriber_id
        JOIN public.subscription_plans p ON p.id = s.plan_id
       WHERE p.org_id = p_org_id AND t.status = 'success'
    ), 0)
    + coalesce((
      SELECT sum(ot.amount)
        FROM public.one_time_payment_transactions ot
        JOIN public.one_time_payments op ON op.id = ot.payment_id
       WHERE op.org_id = p_org_id
    ), 0)
    + coalesce((
      SELECT sum(op.amount)
        FROM public.one_time_payments op
       WHERE op.org_id = p_org_id
         AND op.is_paid = true
         AND NOT EXISTS (SELECT 1 FROM public.one_time_payment_transactions ot WHERE ot.payment_id = op.id)
    ), 0)
$$;

-- Every organisation at once, for the Core Panel list
CREATE OR REPLACE FUNCTION public.org_processed_volumes()
RETURNS TABLE (org_id UUID, processed NUMERIC)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.id, public.org_processed_volume(o.id) FROM public.organizations o
$$;

REVOKE EXECUTE ON FUNCTION public.org_processed_volume(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.org_processed_volumes() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.org_processed_volume(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.org_processed_volumes() TO service_role;

-- True once the org's processed volume has reached its cap
CREATE OR REPLACE FUNCTION public.org_cap_reached(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT o.processing_cap IS NOT NULL AND public.org_processed_volume(o.id) >= o.processing_cap
      FROM public.organizations o
     WHERE o.id = p_org_id
  ), false)
$$;

REVOKE EXECUTE ON FUNCTION public.org_cap_reached(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.org_cap_reached(UUID) TO anon, authenticated, service_role;

-- ── Readiness now also needs room under the cap ─────────────────────────
-- Used by the plan / payment-link insert triggers and the checkout view.
CREATE OR REPLACE FUNCTION public.org_can_accept_payments(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT (o.paystack_connected OR o.uses_platform_key) AND NOT public.org_cap_reached(o.id)
      FROM public.organizations o
     WHERE o.id = p_org_id
  ), false)
$$;

CREATE OR REPLACE FUNCTION public.require_org_payments_enabled()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.org_cap_reached(NEW.org_id) THEN
    RAISE EXCEPTION 'Payments are paused: this organisation has reached its processing cap. Contact Recurra to raise it.'
      USING ERRCODE = 'P0001', HINT = 'processing_cap_reached';
  END IF;
  IF NOT public.org_can_accept_payments(NEW.org_id) THEN
    RAISE EXCEPTION 'Payments are not enabled for this organisation. Add your Paystack keys in Settings or request the Recurra platform key.'
      USING ERRCODE = 'P0001', HINT = 'payments_not_enabled';
  END IF;
  RETURN NEW;
END;
$$;

-- Same columns as before, now cap-aware
CREATE OR REPLACE VIEW public.organization_profiles AS
  SELECT id, org_name, logo_url, email, public.org_can_accept_payments(id) AS accepting_payments
    FROM public.organizations;

REVOKE ALL ON public.organization_profiles FROM anon, authenticated;
GRANT SELECT ON public.organization_profiles TO anon, authenticated;
