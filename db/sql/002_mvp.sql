-- MVP additions. Idempotent.

-- Daily attendance: one row per student per day (NULL subject = whole-day). Plain unique index treats NULLs as distinct.
CREATE UNIQUE INDEX IF NOT EXISTS att_daily_uq ON public.attendance (student_id, date) WHERE subject_id IS NULL;

-- Supabase exposes `public` through its Data API (anon/authenticated). EIMS never uses it: deny everything.
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
    END IF;
  END LOOP;
END $$;

-- Global lookup tables: RLS on, readable only by the app role.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['plans','permissions','role_permissions'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS app_read ON public.%I', t);
    EXECUTE format('CREATE POLICY app_read ON public.%I FOR SELECT TO eims_app USING (true)', t);
  END LOOP;
END $$;
