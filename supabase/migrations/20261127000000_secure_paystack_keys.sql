-- Secure Paystack secret keys
--
-- Before: organizations.paystack_secret_key held each key in plain text, and the
-- "Public can view organization basics" policy (USING true) let anyone holding the
-- public anon key read every column of every organisation, keys included.
--
-- After:
--   * Secret keys live encrypted in Supabase Vault. The only way to read one is
--     get_org_paystack_secret / list_org_paystack_secrets, which only the service
--     role (edge functions) can execute. No browser session can call them.
--   * organizations keeps only safe facts: connected, last 4 characters, when changed.
--   * Those status columns (and the public key / managed flag) can't be edited from
--     the browser; they change only through edge functions.
--   * The public policy is replaced by organization_profiles, a view with just the
--     fields checkout pages need.

-- Vault is installed on every hosted Supabase project; this is a no-op there
CREATE EXTENSION IF NOT EXISTS supabase_vault;

-- ── Safe status columns ──────────────────────────────────────────────────
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS paystack_connected BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS paystack_key_last4 TEXT,
  ADD COLUMN IF NOT EXISTS paystack_keys_updated_at TIMESTAMPTZ;

-- ── Pointer from organisation to its Vault secret (no policies: nobody reads it) ──
CREATE TABLE IF NOT EXISTS public.organization_paystack_secrets (
  org_id UUID PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  vault_secret_id UUID NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.organization_paystack_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.organization_paystack_secrets FROM anon, authenticated;

-- Removes the Vault secret when an organisation is deleted
CREATE OR REPLACE FUNCTION public.delete_org_paystack_vault_secret()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault
AS $$
BEGIN
  DELETE FROM vault.secrets WHERE id = OLD.vault_secret_id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS delete_org_paystack_vault_secret ON public.organization_paystack_secrets;
CREATE TRIGGER delete_org_paystack_vault_secret
AFTER DELETE ON public.organization_paystack_secrets
FOR EACH ROW EXECUTE FUNCTION public.delete_org_paystack_vault_secret();

-- ── Service-role-only accessors ──────────────────────────────────────────
-- Store, replace or (with an empty secret) remove an organisation's secret key
CREATE OR REPLACE FUNCTION public.set_org_paystack_secret(p_org_id UUID, p_secret TEXT, p_actor UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault
AS $$
DECLARE
  v_secret_id UUID;
BEGIN
  SELECT vault_secret_id INTO v_secret_id FROM public.organization_paystack_secrets WHERE org_id = p_org_id;

  IF p_secret IS NULL OR btrim(p_secret) = '' THEN
    DELETE FROM public.organization_paystack_secrets WHERE org_id = p_org_id; -- trigger removes the Vault row
    UPDATE public.organizations
       SET paystack_connected = false, paystack_key_last4 = NULL, paystack_keys_updated_at = now()
     WHERE id = p_org_id;
    RETURN;
  END IF;

  IF v_secret_id IS NULL THEN
    v_secret_id := vault.create_secret(btrim(p_secret), 'org_paystack_secret_' || p_org_id::text || '_' || extract(epoch FROM clock_timestamp())::text, 'Paystack secret key');
    INSERT INTO public.organization_paystack_secrets (org_id, vault_secret_id, updated_by)
    VALUES (p_org_id, v_secret_id, p_actor);
  ELSE
    PERFORM vault.update_secret(v_secret_id, btrim(p_secret));
    UPDATE public.organization_paystack_secrets SET updated_at = now(), updated_by = p_actor WHERE org_id = p_org_id;
  END IF;

  UPDATE public.organizations
     SET paystack_connected = true, paystack_key_last4 = right(btrim(p_secret), 4), paystack_keys_updated_at = now()
   WHERE id = p_org_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_org_paystack_secret(p_org_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, vault
AS $$
  SELECT ds.decrypted_secret
    FROM public.organization_paystack_secrets s
    JOIN vault.decrypted_secrets ds ON ds.id = s.vault_secret_id
   WHERE s.org_id = p_org_id
$$;

-- For platform jobs that loop over every organisation with its own key
CREATE OR REPLACE FUNCTION public.list_org_paystack_secrets()
RETURNS TABLE (org_id UUID, secret TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, vault
AS $$
  SELECT s.org_id, ds.decrypted_secret
    FROM public.organization_paystack_secrets s
    JOIN vault.decrypted_secrets ds ON ds.id = s.vault_secret_id
$$;

-- Postgres grants EXECUTE to PUBLIC by default, and Supabase grants it to anon and
-- authenticated on new functions. Take it back from all of them.
REVOKE EXECUTE ON FUNCTION public.set_org_paystack_secret(UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_org_paystack_secret(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.list_org_paystack_secrets() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_org_paystack_vault_secret() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_org_paystack_secret(UUID, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_org_paystack_secret(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.list_org_paystack_secrets() TO service_role;

-- ── Move existing keys into Vault, then remove the plain-text column ─────
DO $$
DECLARE
  r RECORD;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'organizations' AND column_name = 'paystack_secret_key'
  ) THEN
    FOR r IN EXECUTE
      'SELECT id, paystack_secret_key FROM public.organizations WHERE coalesce(btrim(paystack_secret_key), '''') <> '''''
    LOOP
      PERFORM public.set_org_paystack_secret(r.id, r.paystack_secret_key, NULL);
    END LOOP;
  END IF;
END;
$$;

ALTER TABLE public.organizations DROP COLUMN IF EXISTS paystack_secret_key;

-- ── Key status can only change through edge functions ────────────────────
-- Browser sessions run as anon/authenticated. Without this, an owner could flip
-- paystack_connected or recurra_keys_managed on their own row through the API.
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
    RETURN NEW;
  END IF;

  IF NEW.paystack_connected IS DISTINCT FROM OLD.paystack_connected
     OR NEW.paystack_key_last4 IS DISTINCT FROM OLD.paystack_key_last4
     OR NEW.paystack_keys_updated_at IS DISTINCT FROM OLD.paystack_keys_updated_at
     OR NEW.paystack_public_key IS DISTINCT FROM OLD.paystack_public_key
     OR NEW.recurra_keys_managed IS DISTINCT FROM OLD.recurra_keys_managed THEN
    RAISE EXCEPTION 'Paystack keys can only be changed through Recurra'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_org_paystack_columns ON public.organizations;
CREATE TRIGGER protect_org_paystack_columns
BEFORE INSERT OR UPDATE ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.protect_org_paystack_columns();

-- ── Replace the open read policy ─────────────────────────────────────────
-- It exposed bank details, KYC documents and (until now) secret keys to anyone.
DROP POLICY IF EXISTS "Public can view organization basics" ON public.organizations;

-- What checkout, subscribe and search pages need, and nothing more.
-- Runs with the view owner's rights, so it works without a policy on the table.
CREATE OR REPLACE VIEW public.organization_profiles AS
  SELECT id, org_name, logo_url, email
    FROM public.organizations;

REVOKE ALL ON public.organization_profiles FROM anon, authenticated;
GRANT SELECT ON public.organization_profiles TO anon, authenticated;

-- Core Panel department staff (auditor, IT admin, marketing) read organisations from
-- the browser on several pages; they relied on the public policy before.
DROP POLICY IF EXISTS "Core Panel staff can view organizations" ON public.organizations;
CREATE POLICY "Core Panel staff can view organizations"
ON public.organizations
FOR SELECT
USING (public.has_superadmin_panel_access(auth.uid()));
