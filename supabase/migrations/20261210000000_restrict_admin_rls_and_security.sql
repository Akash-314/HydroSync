-- =============================================================================
-- Migration: 20261210000000_restrict_admin_rls_and_security.sql
-- Description: Restricts all admin privileges, RLS policies, and storage controls
--              strictly to the single verified authorized owner email:
--              akvines944@gmail.com
-- Project: HydroSync Innovations LLP
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Authoritative Server-Side Admin Verification Function
--    Reads auth.users directly (SECURITY DEFINER) — never trusts user_metadata
--    or client-provided role claims, and requires email_confirmed_at IS NOT NULL.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_authorized_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = auth.uid()
      AND LOWER(TRIM(COALESCE(u.email, ''))) = 'akvines944@gmail.com'
      AND u.email_confirmed_at IS NOT NULL
      AND (u.banned_until IS NULL OR u.banned_until <= NOW())
      AND u.deleted_at IS NULL
  );
$$;

REVOKE ALL ON FUNCTION public.is_authorized_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_authorized_admin() TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. Lock Down public.admin_users Provisioning & Role Escalation
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_single_authorized_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF LOWER(TRIM(COALESCE(NEW.email, ''))) <> 'akvines944@gmail.com' THEN
    RAISE EXCEPTION 'Security policy violation: administrator provisioning is restricted strictly to the primary authorized owner account.';
  END IF;
  NEW.email := LOWER(TRIM(NEW.email));
  NEW.role := 'owner';
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'admin_users') THEN
    -- Remove any unauthorized records if present
    DELETE FROM public.admin_users WHERE LOWER(TRIM(email)) <> 'akvines944@gmail.com';

    DROP TRIGGER IF EXISTS trg_enforce_single_authorized_admin ON public.admin_users;
    CREATE TRIGGER trg_enforce_single_authorized_admin
      BEFORE INSERT OR UPDATE ON public.admin_users
      FOR EACH ROW
      EXECUTE FUNCTION public.enforce_single_authorized_admin();

    ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "admin_users_self_or_super_admin" ON public.admin_users;
    DROP POLICY IF EXISTS "admin_users_super_admin_manage" ON public.admin_users;
    DROP POLICY IF EXISTS "admin_users_service_role" ON public.admin_users;
    DROP POLICY IF EXISTS "admin_users_authorized_only" ON public.admin_users;

    CREATE POLICY "admin_users_authorized_only"
      ON public.admin_users
      FOR ALL
      TO authenticated
      USING (public.is_authorized_admin())
      WITH CHECK (public.is_authorized_admin());

    REVOKE ALL ON TABLE public.admin_users FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_users TO authenticated, service_role;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 3. Restrict Submission Tables (Private Data: Public INSERT only, Admin Read/Write)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
  admin_tables TEXT[] := ARRAY[
    'contact_enquiries',
    'internship_applications',
    'course_enquiries',
    'event_registrations',
    'institutional_enquiries',
    'career_applications',
    'newsletter_subscriptions'
  ];
BEGIN
  FOREACH tbl IN ARRAY admin_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);

      -- Drop overly permissive legacy SELECT policies
      EXECUTE format('DROP POLICY IF EXISTS "contact_enquiries_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "internship_apps_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "course_enquiries_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "event_registrations_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "institutional_enquiries_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "career_apps_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "newsletter_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_authorized_admin_all" ON public.%I', tbl, tbl);

      EXECUTE format(
        'CREATE POLICY "%s_authorized_admin_all" ON public.%I FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin())',
        tbl, tbl
      );

      REVOKE SELECT, UPDATE, DELETE, TRUNCATE ON TABLE public.contact_enquiries FROM anon;
    END IF;
  END LOOP;
END $$;

-- Ensure anon has INSERT-only privileges on submission tables
DO $$
DECLARE
  tbl TEXT;
  sub_tables TEXT[] := ARRAY[
    'contact_enquiries',
    'internship_applications',
    'course_enquiries',
    'event_registrations',
    'institutional_enquiries',
    'career_applications',
    'newsletter_subscriptions'
  ];
BEGIN
  FOREACH tbl IN ARRAY sub_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      EXECUTE format('REVOKE SELECT, UPDATE, DELETE, TRUNCATE ON TABLE public.%I FROM anon', tbl);
      EXECUTE format('GRANT INSERT ON TABLE public.%I TO anon', tbl);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated, service_role', tbl);
    END IF;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 4. Restrict Catalog & CMS Tables (Public Read Published, Only Admin Write)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
  cat_tables TEXT[] := ARRAY[
    'courses',
    'internship_programs',
    'services',
    'events',
    'projects',
    'team_members',
    'faqs',
    'testimonials',
    'partners',
    'site_settings',
    'gallery_items',
    'blog_posts',
    'course_batches',
    'internship_batches',
    'batches',
    'internship_form_fields',
    'form_field_configs',
    'page_contents',
    'page_sections'
  ];
BEGIN
  FOREACH tbl IN ARRAY cat_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);

      -- Drop legacy permissive policies
      EXECUTE format('DROP POLICY IF EXISTS "courses_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "internship_programs_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "services_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "events_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "projects_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "team_members_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "faqs_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "testimonials_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "partners_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "site_settings_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "Allow service role full access to gallery items" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "blog_posts_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "course_batches_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "internship_batches_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "batches_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "internship_form_fields_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "form_fields_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "page_contents_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "page_sections_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_authorized_admin_all" ON public.%I', tbl, tbl);

      EXECUTE format(
        'CREATE POLICY "%s_authorized_admin_all" ON public.%I FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin())',
        tbl, tbl
      );

      EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.%I FROM anon', tbl);
      EXECUTE format('GRANT SELECT ON TABLE public.%I TO anon', tbl);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated, service_role', tbl);
    END IF;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 5. Restrict Internal Audit / Status / Revision Tables (Authorized Admin Only)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
  internal_tables TEXT[] := ARRAY[
    'admin_activity_logs',
    'admin_audit_logs',
    'application_status_history',
    'candidate_status_history',
    'content_revisions'
  ];
BEGIN
  FOREACH tbl IN ARRAY internal_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);

      EXECUTE format('DROP POLICY IF EXISTS "admin_activity_logs_admin_read" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "admin_activity_logs_admin_insert" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "admin_audit_logs_read" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "admin_audit_logs_insert" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "app_history_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "candidate_history_admin" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "content_revisions_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_authorized_admin_all" ON public.%I', tbl, tbl);

      EXECUTE format(
        'CREATE POLICY "%s_authorized_admin_all" ON public.%I FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin())',
        tbl, tbl
      );

      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', tbl);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated, service_role', tbl);
    END IF;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 6. Storage Bucket Security Hardening (storage.objects)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "public_read_public_buckets" ON storage.objects;
CREATE POLICY "public_read_public_buckets"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('public-assets', 'project-media', 'gallery'));

DROP POLICY IF EXISTS "allow_applicant_upload_attachments" ON storage.objects;
CREATE POLICY "allow_applicant_upload_attachments"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'application-attachments' AND
    (storage.extension(name) IN ('pdf', 'doc', 'docx', 'zip'))
  );

DROP POLICY IF EXISTS "allow_admin_read_attachments" ON storage.objects;
CREATE POLICY "allow_admin_read_attachments"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'application-attachments' AND
    public.is_authorized_admin()
  );

DROP POLICY IF EXISTS "allow_admin_manage_all_storage" ON storage.objects;
CREATE POLICY "allow_admin_manage_all_storage"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());
