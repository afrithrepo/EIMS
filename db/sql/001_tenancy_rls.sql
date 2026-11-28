-- Run AFTER drizzle-kit migrations. Idempotent. Requires an owner/admin connection.
-- Defense in depth: the app layer scopes every query, and Postgres RLS enforces tenant isolation again.

CREATE SCHEMA IF NOT EXISTS app;

-- Roles (set passwords out-of-band; never commit them)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='eims_app')      THEN CREATE ROLE eims_app      LOGIN NOSUPERUSER NOBYPASSRLS; END IF;
  -- On Supabase, creating BYPASSRLS roles needs superuser. Use the built-in `postgres` role for DATABASE_PLATFORM_URL instead.
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='eims_platform') THEN CREATE ROLE eims_platform LOGIN NOSUPERUSER BYPASSRLS; END IF;
  EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'eims_platform not created; use the postgres role for DATABASE_PLATFORM_URL';
  END;
END $$;

CREATE OR REPLACE FUNCTION app.current_institution() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.institution_id', true), '')::uuid $$;

-- updated_at trigger
CREATE OR REPLACE FUNCTION app.touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns
           WHERE table_schema='public' AND column_name='updated_at' LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_touch ON public.%I', t.table_name);
    EXECUTE format('CREATE TRIGGER trg_touch BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at()', t.table_name);
  END LOOP;
END $$;

-- Tenant RLS on every table that has institution_id (NOT NULL tables: strict match)
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT c.table_name, c.is_nullable
    FROM information_schema.columns c
    WHERE c.table_schema='public' AND c.column_name='institution_id'
      AND c.table_name NOT IN ('roles')          -- roles handled below (system roles have NULL tenant)
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.table_name);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',  t.table_name);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON public.%I', t.table_name);
    EXECUTE format('CREATE POLICY tenant_isolation ON public.%I
                    USING (institution_id = app.current_institution())
                    WITH CHECK (institution_id = app.current_institution())', t.table_name);
  END LOOP;
END $$;

-- institutions: a tenant can only see itself
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON public.institutions;
CREATE POLICY tenant_isolation ON public.institutions USING (id = app.current_institution());

-- roles: tenant roles + built-in system roles (read-only to tenants)
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS roles_read ON public.roles;
DROP POLICY IF EXISTS roles_write ON public.roles;
CREATE POLICY roles_read  ON public.roles FOR SELECT USING (institution_id IS NULL OR institution_id = app.current_institution());
CREATE POLICY roles_write ON public.roles FOR ALL    USING (institution_id = app.current_institution()) WITH CHECK (institution_id = app.current_institution());

-- user_roles / role_permissions have no institution_id: scope through their parent
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON public.user_roles;
CREATE POLICY tenant_isolation ON public.user_roles
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = user_id AND u.institution_id = app.current_institution()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.users u WHERE u.id = user_id AND u.institution_id = app.current_institution()));

-- Platform-staff users (institution_id NULL) are invisible to the app role by construction.
-- Unique platform emails (NULLs are distinct in the composite unique index)
CREATE UNIQUE INDEX IF NOT EXISTS users_platform_email_uq ON public.users (lower(email)) WHERE institution_id IS NULL;
DO $$ BEGIN ALTER TABLE public.users ADD CONSTRAINT users_email_lower_ck CHECK (email = lower(email)) NOT VALID; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Money & data sanity
DO $$ BEGIN ALTER TABLE public.payments       ADD CONSTRAINT pay_amount_pos_ck  CHECK (amount_paise > 0) NOT VALID; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public.invoices       ADD CONSTRAINT inv_total_nonneg_ck CHECK (total_paise >= 0) NOT VALID; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public.exam_schedules ADD CONSTRAINT es_marks_ck CHECK (max_marks > 0 AND (pass_marks IS NULL OR pass_marks <= max_marks)) NOT VALID; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public.timetable_slots ADD CONSTRAINT tt_time_ck CHECK (ends_at > starts_at AND weekday BETWEEN 1 AND 7) NOT VALID; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Grants. App role: no DDL, no platform tables write.
GRANT USAGE ON SCHEMA public, app TO eims_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO eims_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO eims_app;
REVOKE INSERT, UPDATE, DELETE ON public.plans, public.permissions, public.role_permissions FROM eims_app;

-- Append-only tables: no UPDATE/DELETE for anyone but the owner
REVOKE UPDATE, DELETE ON public.audit_logs, public.login_logs, public.ai_usage_logs, public.ai_messages, public.notification_dedupe_keys FROM eims_app;
REVOKE UPDATE, DELETE ON public.payments FROM eims_app;  -- status changes go through a SECURITY DEFINER fn in M5
