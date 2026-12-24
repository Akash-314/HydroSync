-- =============================================================================
-- HYDROSYNC INNOVATIONS LLP — COMPLETE CONSOLIDATED DATABASE SYNC & PERMISSIONS
-- Run this script in your Supabase Dashboard: SQL Editor -> New Query -> Run
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. SCHEMA, ROLE PRIVILEGES & CORE SECURITY FUNCTIONS
--    Defined upfront so all policies below can reference them in any execution order
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

-- Timestamp trigger utility
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Server-side verified admin allowlist function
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
-- 2. ADMIN PORTAL, CMS & MANAGEMENT TABLES
-- -----------------------------------------------------------------------------

-- Admin Users & Membership
CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
    role TEXT NOT NULL DEFAULT 'manager' CHECK (role IN ('owner', 'super_admin', 'manager', 'course_manager', 'internship_manager', 'content_editor')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    last_sign_in_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_admin_users_email ON public.admin_users(email);
CREATE INDEX IF NOT EXISTS idx_admin_users_role ON public.admin_users(role);
CREATE INDEX IF NOT EXISTS idx_admin_users_is_active ON public.admin_users(is_active);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_users_self_or_super_admin" ON public.admin_users;
CREATE POLICY "admin_users_self_or_super_admin"
    ON public.admin_users
    FOR SELECT
    TO authenticated
    USING (
        auth.uid() = id OR
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.role IN ('owner', 'super_admin') AND au.is_active = true
        )
    );

DROP POLICY IF EXISTS "admin_users_super_admin_manage" ON public.admin_users;
CREATE POLICY "admin_users_super_admin_manage"
    ON public.admin_users
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.role IN ('owner', 'super_admin') AND au.is_active = true
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.role IN ('owner', 'super_admin') AND au.is_active = true
        )
    );

DROP POLICY IF EXISTS "admin_users_service_role" ON public.admin_users;
CREATE POLICY "admin_users_service_role"
    ON public.admin_users
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    admin_email TEXT NOT NULL,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action ON public.admin_audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON public.admin_audit_logs(created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_audit_logs_read" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_read"
    ON public.admin_audit_logs
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.role IN ('owner', 'super_admin') AND au.is_active = true
        )
    );

DROP POLICY IF EXISTS "admin_audit_logs_insert" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_insert"
    ON public.admin_audit_logs
    FOR INSERT
    TO authenticated, service_role
    WITH CHECK (true);

-- Candidate Status History
CREATE TABLE IF NOT EXISTS public.candidate_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL,
    previous_status TEXT,
    new_status TEXT NOT NULL,
    changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_candidate_history_app_id ON public.candidate_status_history(application_id);

ALTER TABLE public.candidate_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "candidate_history_admin" ON public.candidate_status_history;
CREATE POLICY "candidate_history_admin"
    ON public.candidate_status_history
    FOR ALL
    TO authenticated, service_role
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    );

-- Batches
CREATE TABLE IF NOT EXISTS public.batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_type TEXT NOT NULL CHECK (program_type IN ('course', 'internship')),
    program_id UUID,
    title TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE,
    capacity INT NOT NULL DEFAULT 30,
    enrolled_count INT NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'enrolling', 'in_progress', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "batches_public_read" ON public.batches;
CREATE POLICY "batches_public_read"
    ON public.batches
    FOR SELECT
    TO anon, authenticated
    USING (status IN ('upcoming', 'enrolling', 'in_progress'));

DROP POLICY IF EXISTS "batches_admin_all" ON public.batches;
CREATE POLICY "batches_admin_all"
    ON public.batches
    FOR ALL
    TO authenticated, service_role
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    );

-- Form Field Configurations
CREATE TABLE IF NOT EXISTS public.form_field_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_type TEXT NOT NULL,
    field_key TEXT NOT NULL,
    field_label TEXT NOT NULL,
    field_type TEXT NOT NULL DEFAULT 'text',
    is_required BOOLEAN NOT NULL DEFAULT false,
    options JSONB DEFAULT '[]'::jsonb,
    placeholder TEXT,
    help_text TEXT,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE (form_type, field_key)
);

ALTER TABLE public.form_field_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "form_fields_public_read" ON public.form_field_configs;
CREATE POLICY "form_fields_public_read"
    ON public.form_field_configs
    FOR SELECT
    TO anon, authenticated
    USING (is_active = true);

DROP POLICY IF EXISTS "form_fields_admin_all" ON public.form_field_configs;
CREATE POLICY "form_fields_admin_all"
    ON public.form_field_configs
    FOR ALL
    TO authenticated, service_role
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    );

-- Page Sections CMS
CREATE TABLE IF NOT EXISTS public.page_sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    page_slug TEXT NOT NULL,
    section_key TEXT NOT NULL,
    title TEXT,
    subtitle TEXT,
    badge TEXT,
    content TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    is_visible BOOLEAN NOT NULL DEFAULT true,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE (page_slug, section_key)
);

ALTER TABLE public.page_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "page_sections_public_read" ON public.page_sections;
CREATE POLICY "page_sections_public_read"
    ON public.page_sections
    FOR SELECT
    TO anon, authenticated
    USING (is_visible = true);

DROP POLICY IF EXISTS "page_sections_admin_all" ON public.page_sections;
CREATE POLICY "page_sections_admin_all"
    ON public.page_sections
    FOR ALL
    TO authenticated, service_role
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    );

-- Blog Posts & Resources
CREATE TABLE IF NOT EXISTS public.blog_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    excerpt TEXT NOT NULL,
    content TEXT NOT NULL,
    cover_image_url TEXT,
    author_name TEXT NOT NULL DEFAULT 'HydroSync Engineering Team',
    category TEXT NOT NULL DEFAULT 'IoT & Embedded',
    tags TEXT[] DEFAULT '{}',
    read_time_minutes INT NOT NULL DEFAULT 5,
    is_published BOOLEAN NOT NULL DEFAULT true,
    published_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_slug ON public.blog_posts(slug);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON public.blog_posts(is_published);

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "blog_posts_public_read" ON public.blog_posts;
CREATE POLICY "blog_posts_public_read"
    ON public.blog_posts
    FOR SELECT
    TO anon, authenticated
    USING (is_published = true);

DROP POLICY IF EXISTS "blog_posts_admin_all" ON public.blog_posts;
CREATE POLICY "blog_posts_admin_all"
    ON public.blog_posts
    FOR ALL
    TO authenticated, service_role
    USING (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admin_users au
            WHERE au.id = auth.uid() AND au.is_active = true
        ) OR auth.role() = 'service_role'
    );

-- Gallery Items Table
CREATE TABLE IF NOT EXISTS public.gallery_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Laboratory',
    image_url TEXT NOT NULL,
    caption TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_gallery_items_category ON public.gallery_items(category);
CREATE INDEX IF NOT EXISTS idx_gallery_items_published ON public.gallery_items(is_published, display_order);

ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read published gallery items" ON public.gallery_items;
CREATE POLICY "Allow public read published gallery items"
    ON public.gallery_items FOR SELECT
    USING (is_published = TRUE);

DROP POLICY IF EXISTS "Allow service role full access to gallery items" ON public.gallery_items;
CREATE POLICY "Allow service role full access to gallery items"
    ON public.gallery_items FOR ALL
    USING (auth.role() = 'service_role' OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.id = auth.uid() AND au.is_active = true))
    WITH CHECK (auth.role() = 'service_role' OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.id = auth.uid() AND au.is_active = true));

DROP TRIGGER IF EXISTS trg_gallery_items_updated_at ON public.gallery_items;
CREATE TRIGGER trg_gallery_items_updated_at
    BEFORE UPDATE ON public.gallery_items
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================================================
-- 4. APPLY RESTRICTIVE SINGLE-ADMIN RLS & STORAGE SECURITY
--    Appended security hardening for HydroSync Innovations LLP
-- =============================================================================
-- Ensure all admin/management tables referenced by the codebase also exist
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
    admin_email TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.application_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id TEXT NOT NULL,
    application_type TEXT NOT NULL CHECK (application_type IN ('internship', 'career', 'course', 'contact', 'event', 'institutional')),
    old_status TEXT NOT NULL,
    new_status TEXT NOT NULL,
    changed_by UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
    changed_by_email TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.page_contents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    page_slug TEXT NOT NULL,
    section_key TEXT NOT NULL,
    title TEXT,
    subtitle TEXT,
    content TEXT,
    media_url TEXT,
    cta_text TEXT,
    cta_url TEXT,
    secondary_cta_text TEXT,
    secondary_cta_url TEXT,
    extra_data JSONB DEFAULT '{}'::jsonb,
    display_order INT NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT true,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(page_slug, section_key)
);

CREATE TABLE IF NOT EXISTS public.content_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    page_slug TEXT NOT NULL,
    section_key TEXT NOT NULL,
    version_number INT NOT NULL DEFAULT 1,
    snapshot JSONB NOT NULL,
    created_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.internship_form_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    field_key TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL,
    field_type TEXT NOT NULL CHECK (field_type IN ('text', 'email', 'tel', 'select', 'radio', 'textarea', 'file', 'checkbox')),
    placeholder TEXT,
    help_text TEXT,
    is_required BOOLEAN NOT NULL DEFAULT true,
    options JSONB DEFAULT '[]'::jsonb,
    display_order INT NOT NULL DEFAULT 0,
    is_enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Server-side verified admin allowlist function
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

DELETE FROM public.admin_users WHERE LOWER(TRIM(email)) <> 'akvines944@gmail.com';
DROP TRIGGER IF EXISTS trg_enforce_single_authorized_admin ON public.admin_users;
CREATE TRIGGER trg_enforce_single_authorized_admin
  BEFORE INSERT OR UPDATE ON public.admin_users
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_single_authorized_admin();

-- Replace all permissive authenticated policies with public.is_authorized_admin()
DO $$
DECLARE
  tbl TEXT;
  all_protected_tables TEXT[] := ARRAY[
    'admin_users',
    'admin_activity_logs',
    'admin_audit_logs',
    'application_status_history',
    'candidate_status_history',
    'content_revisions',
    'contact_enquiries',
    'internship_applications',
    'course_enquiries',
    'event_registrations',
    'institutional_enquiries',
    'career_applications',
    'newsletter_subscriptions'
  ];
BEGIN
  FOREACH tbl IN ARRAY all_protected_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "contact_enquiries_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "internship_apps_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "course_enquiries_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "event_registrations_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "institutional_enquiries_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "career_apps_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "newsletter_admin_select" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "admin_users_self_or_super_admin" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "admin_users_super_admin_manage" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "admin_audit_logs_read" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "admin_audit_logs_insert" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "candidate_history_admin" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_authorized_admin_all" ON public.%I', tbl, tbl);
      EXECUTE format('CREATE POLICY "%s_authorized_admin_all" ON public.%I FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin())', tbl, tbl);
    END IF;
  END LOOP;
END $$;

DO $$
DECLARE
  tbl TEXT;
  cat_tables TEXT[] := ARRAY[
    'courses', 'internship_programs', 'services', 'events', 'projects',
    'team_members', 'faqs', 'testimonials', 'partners', 'site_settings',
    'gallery_items', 'blog_posts', 'batches', 'form_field_configs',
    'page_sections', 'page_contents', 'internship_form_fields'
  ];
BEGIN
  FOREACH tbl IN ARRAY cat_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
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
      EXECUTE format('DROP POLICY IF EXISTS "batches_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "form_fields_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "page_sections_admin_all" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "%s_authorized_admin_all" ON public.%I', tbl, tbl);
      EXECUTE format('CREATE POLICY "%s_authorized_admin_all" ON public.%I FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin())', tbl, tbl);
      EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.%I FROM anon', tbl);
    END IF;
  END LOOP;
END $$;

-- Storage bucket policies restricted to verified authorized admin
DROP POLICY IF EXISTS "allow_admin_read_attachments" ON storage.objects;
CREATE POLICY "allow_admin_read_attachments"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'application-attachments' AND public.is_authorized_admin());

DROP POLICY IF EXISTS "allow_admin_manage_all_storage" ON storage.objects;
CREATE POLICY "allow_admin_manage_all_storage"
  ON storage.objects FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Clean Grants
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON public.courses, public.internship_programs, public.services, public.events, public.projects, public.team_members, public.faqs, public.testimonials, public.partners, public.site_settings, public.gallery_items, public.blog_posts, public.batches, public.form_field_configs, public.page_sections, public.page_contents, public.internship_form_fields TO anon;
GRANT INSERT ON public.contact_enquiries, public.internship_applications, public.course_enquiries, public.event_registrations, public.institutional_enquiries, public.career_applications, public.newsletter_subscriptions TO anon;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

-- =============================================================================
-- 5. MINIMAL CONTENT ARCHITECTURE & OPTIONAL-FIELD CMS SCHEMA
-- =============================================================================
ALTER TABLE public.courses
  ALTER COLUMN category DROP NOT NULL,
  ALTER COLUMN level DROP NOT NULL,
  ALTER COLUMN duration_weeks DROP NOT NULL,
  ALTER COLUMN learning_mode DROP NOT NULL,
  ALTER COLUMN price_inr DROP NOT NULL,
  ALTER COLUMN short_description DROP NOT NULL;

ALTER TABLE public.courses DROP CONSTRAINT IF EXISTS courses_category_check;
ALTER TABLE public.courses DROP CONSTRAINT IF EXISTS courses_level_check;
ALTER TABLE public.courses DROP CONSTRAINT IF EXISTS courses_duration_weeks_check;
ALTER TABLE public.courses DROP CONSTRAINT IF EXISTS courses_learning_mode_check;

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS duration_label TEXT,
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
  ADD COLUMN IF NOT EXISTS discount_text TEXT,
  ADD COLUMN IF NOT EXISTS detailed_description TEXT,
  ADD COLUMN IF NOT EXISTS eligibility TEXT,
  ADD COLUMN IF NOT EXISTS learning_outcomes TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS technologies TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS instructor_info TEXT,
  ADD COLUMN IF NOT EXISTS certificate_info TEXT,
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "courses_public_read" ON public.courses;
CREATE POLICY "courses_public_read"
  ON public.courses FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');

ALTER TABLE public.internship_programs
  ALTER COLUMN domain DROP NOT NULL,
  ALTER COLUMN duration DROP NOT NULL,
  ALTER COLUMN mode DROP NOT NULL,
  ALTER COLUMN short_description DROP NOT NULL,
  ALTER COLUMN seats_available DROP NOT NULL;

ALTER TABLE public.internship_programs DROP CONSTRAINT IF EXISTS internship_programs_mode_check;

ALTER TABLE public.internship_programs
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS detailed_description TEXT,
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
  ADD COLUMN IF NOT EXISTS prerequisites TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS benefits TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS hardware_package TEXT,
  ADD COLUMN IF NOT EXISTS technologies TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS stipend_info TEXT,
  ADD COLUMN IF NOT EXISTS application_deadline DATE,
  ADD COLUMN IF NOT EXISTS applications_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS resume_required BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS required_documents TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS custom_questions JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "internship_programs_public_read" ON public.internship_programs;
CREATE POLICY "internship_programs_public_read"
  ON public.internship_programs FOR SELECT TO anon, authenticated
  USING (is_active = true AND status = 'published');

CREATE TABLE IF NOT EXISTS public.course_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  batch_name TEXT,
  batch_code TEXT,
  start_date DATE,
  end_date DATE,
  schedule TEXT,
  learning_mode TEXT,
  capacity INT,
  seats_booked INT NOT NULL DEFAULT 0,
  enrollment_open_date DATE,
  enrollment_close_date DATE,
  is_open BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public.course_batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "course_batches_public_read" ON public.course_batches;
CREATE POLICY "course_batches_public_read" ON public.course_batches FOR SELECT TO anon, authenticated USING (is_open = true);
DROP POLICY IF EXISTS "course_batches_authorized_admin_all" ON public.course_batches;
CREATE POLICY "course_batches_authorized_admin_all" ON public.course_batches FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin());

CREATE TABLE IF NOT EXISTS public.internship_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID REFERENCES public.internship_programs(id) ON DELETE CASCADE,
  batch_name TEXT,
  batch_code TEXT,
  start_date DATE,
  end_date DATE,
  schedule TEXT,
  duration_weeks INT,
  mode TEXT,
  capacity INT,
  seats_enrolled INT NOT NULL DEFAULT 0,
  application_deadline DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public.internship_batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "internship_batches_public_read" ON public.internship_batches;
CREATE POLICY "internship_batches_public_read" ON public.internship_batches FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS "internship_batches_authorized_admin_all" ON public.internship_batches;
CREATE POLICY "internship_batches_authorized_admin_all" ON public.internship_batches FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin());

ALTER TABLE public.services ALTER COLUMN category DROP NOT NULL, ALTER COLUMN summary DROP NOT NULL;
ALTER TABLE public.services DROP CONSTRAINT IF EXISTS services_category_check;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS image_url TEXT, ADD COLUMN IF NOT EXISTS features TEXT[] DEFAULT '{}', ADD COLUMN IF NOT EXISTS deliverables TEXT[] DEFAULT '{}', ADD COLUMN IF NOT EXISTS technologies TEXT[] DEFAULT '{}', ADD COLUMN IF NOT EXISTS specifications JSONB DEFAULT '[]'::jsonb, ADD COLUMN IF NOT EXISTS cta_text TEXT, ADD COLUMN IF NOT EXISTS cta_url TEXT, ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')), ADD COLUMN IF NOT EXISTS created_by UUID, ADD COLUMN IF NOT EXISTS updated_by UUID;
DROP POLICY IF EXISTS "services_public_read" ON public.services;
CREATE POLICY "services_public_read" ON public.services FOR SELECT TO anon, authenticated USING (is_active = true AND status = 'published');

ALTER TABLE public.events ALTER COLUMN event_type DROP NOT NULL, ALTER COLUMN start_date DROP NOT NULL, ALTER COLUMN venue DROP NOT NULL, ALTER COLUMN mode DROP NOT NULL, ALTER COLUMN description DROP NOT NULL, ALTER COLUMN max_seats DROP NOT NULL;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_event_type_check;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_mode_check;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS category TEXT, ADD COLUMN IF NOT EXISTS event_time TEXT, ADD COLUMN IF NOT EXISTS cover_image_url TEXT, ADD COLUMN IF NOT EXISTS registration_link TEXT, ADD COLUMN IF NOT EXISTS registration_deadline DATE, ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '[]'::jsonb, ADD COLUMN IF NOT EXISTS gallery_urls TEXT[] DEFAULT '{}', ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')), ADD COLUMN IF NOT EXISTS created_by UUID, ADD COLUMN IF NOT EXISTS updated_by UUID;
DROP POLICY IF EXISTS "events_public_read" ON public.events;
CREATE POLICY "events_public_read" ON public.events FOR SELECT TO anon, authenticated USING (is_open = true AND status = 'published');

ALTER TABLE public.projects ALTER COLUMN category DROP NOT NULL, ALTER COLUMN problem_statement DROP NOT NULL, ALTER COLUMN technical_solution DROP NOT NULL;
ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_category_check;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS description TEXT, ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}', ADD COLUMN IF NOT EXISTS features TEXT[] DEFAULT '{}', ADD COLUMN IF NOT EXISTS documentation_url TEXT, ADD COLUMN IF NOT EXISTS github_url TEXT, ADD COLUMN IF NOT EXISTS outcomes TEXT[] DEFAULT '{}', ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')), ADD COLUMN IF NOT EXISTS created_by UUID, ADD COLUMN IF NOT EXISTS updated_by UUID;
DROP POLICY IF EXISTS "projects_public_read" ON public.projects;
CREATE POLICY "projects_public_read" ON public.projects FOR SELECT TO anon, authenticated USING (is_published = true AND status = 'published');

ALTER TABLE public.team_members ALTER COLUMN role DROP NOT NULL, ALTER COLUMN department DROP NOT NULL;
ALTER TABLE public.team_members ADD COLUMN IF NOT EXISTS skills TEXT[] DEFAULT '{}', ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')), ADD COLUMN IF NOT EXISTS created_by UUID, ADD COLUMN IF NOT EXISTS updated_by UUID;
DROP POLICY IF EXISTS "team_members_public_read" ON public.team_members;
CREATE POLICY "team_members_public_read" ON public.team_members FOR SELECT TO anon, authenticated USING (is_active = true AND status = 'published');

ALTER TABLE public.gallery_items ALTER COLUMN category DROP NOT NULL, ALTER COLUMN image_url DROP NOT NULL;
ALTER TABLE public.gallery_items ADD COLUMN IF NOT EXISTS video_url TEXT, ADD COLUMN IF NOT EXISTS alt_text TEXT, ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')), ADD COLUMN IF NOT EXISTS created_by UUID, ADD COLUMN IF NOT EXISTS updated_by UUID;
DROP POLICY IF EXISTS "Allow public read published gallery items" ON public.gallery_items;
CREATE POLICY "Allow public read published gallery items" ON public.gallery_items FOR SELECT TO anon, authenticated USING (is_published = TRUE AND status = 'published');

ALTER TABLE public.blog_posts ALTER COLUMN excerpt DROP NOT NULL, ALTER COLUMN content DROP NOT NULL, ALTER COLUMN author_name DROP NOT NULL, ALTER COLUMN category DROP NOT NULL, ALTER COLUMN read_time_minutes DROP NOT NULL;
ALTER TABLE public.blog_posts ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb, ADD COLUMN IF NOT EXISTS seo_title TEXT, ADD COLUMN IF NOT EXISTS seo_description TEXT, ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')), ADD COLUMN IF NOT EXISTS created_by UUID, ADD COLUMN IF NOT EXISTS updated_by UUID;
DROP POLICY IF EXISTS "blog_posts_public_read" ON public.blog_posts;
CREATE POLICY "blog_posts_public_read" ON public.blog_posts FOR SELECT TO anon, authenticated USING (is_published = true AND status = 'published');

ALTER TABLE public.testimonials ALTER COLUMN author_title DROP NOT NULL, ALTER COLUMN organization DROP NOT NULL, ALTER COLUMN rating DROP NOT NULL;
ALTER TABLE public.testimonials ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')), ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS display_order INT NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS created_by UUID, ADD COLUMN IF NOT EXISTS updated_by UUID;
DROP POLICY IF EXISTS "testimonials_public_read" ON public.testimonials;
CREATE POLICY "testimonials_public_read" ON public.testimonials FOR SELECT TO anon, authenticated USING (is_published = true AND status = 'published');

ALTER TABLE public.partners ALTER COLUMN partner_type DROP NOT NULL;
ALTER TABLE public.partners DROP CONSTRAINT IF EXISTS partners_partner_type_check;
ALTER TABLE public.partners ADD COLUMN IF NOT EXISTS description TEXT, ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')), ADD COLUMN IF NOT EXISTS created_by UUID, ADD COLUMN IF NOT EXISTS updated_by UUID;
DROP POLICY IF EXISTS "partners_public_read" ON public.partners;
CREATE POLICY "partners_public_read" ON public.partners FOR SELECT TO anon, authenticated USING (is_active = true AND status = 'published');

ALTER TABLE public.faqs ALTER COLUMN category DROP NOT NULL;
ALTER TABLE public.faqs DROP CONSTRAINT IF EXISTS faqs_category_check;
ALTER TABLE public.faqs ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')), ADD COLUMN IF NOT EXISTS created_by UUID, ADD COLUMN IF NOT EXISTS updated_by UUID;
DROP POLICY IF EXISTS "faqs_public_read" ON public.faqs;
CREATE POLICY "faqs_public_read" ON public.faqs FOR SELECT TO anon, authenticated USING (is_published = true AND status = 'published');

CREATE TABLE IF NOT EXISTS public.live_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  subject TEXT,
  description TEXT,
  schedule TEXT,
  duration TEXT,
  instructor TEXT,
  meeting_url TEXT,
  recorded_url TEXT,
  resource_links JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID,
  updated_by UUID
);
ALTER TABLE public.live_classes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "live_classes_public_read" ON public.live_classes;
CREATE POLICY "live_classes_public_read" ON public.live_classes FOR SELECT TO anon, authenticated USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "live_classes_authorized_admin_all" ON public.live_classes;
CREATE POLICY "live_classes_authorized_admin_all" ON public.live_classes FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin());

CREATE TABLE IF NOT EXISTS public.learning_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category TEXT,
  description TEXT,
  file_url TEXT,
  external_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID,
  updated_by UUID
);
ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "learning_resources_public_read" ON public.learning_resources;
CREATE POLICY "learning_resources_public_read" ON public.learning_resources FOR SELECT TO anon, authenticated USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "learning_resources_authorized_admin_all" ON public.learning_resources;
CREATE POLICY "learning_resources_authorized_admin_all" ON public.learning_resources FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin());

CREATE TABLE IF NOT EXISTS public.careers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  department TEXT,
  location TEXT,
  employment_type TEXT,
  description TEXT,
  eligibility TEXT,
  requirements TEXT[] DEFAULT '{}',
  applications_enabled BOOLEAN NOT NULL DEFAULT true,
  form_config JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID,
  updated_by UUID
);
ALTER TABLE public.careers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "careers_public_read" ON public.careers;
CREATE POLICY "careers_public_read" ON public.careers FOR SELECT TO anon, authenticated USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "careers_authorized_admin_all" ON public.careers;
CREATE POLICY "careers_authorized_admin_all" ON public.careers FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin());

CREATE TABLE IF NOT EXISTS public.certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  recognition_details TEXT,
  description TEXT,
  image_url TEXT,
  verification_info TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID,
  updated_by UUID
);
ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "certifications_public_read" ON public.certifications;
CREATE POLICY "certifications_public_read" ON public.certifications FOR SELECT TO anon, authenticated USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "certifications_authorized_admin_all" ON public.certifications;
CREATE POLICY "certifications_authorized_admin_all" ON public.certifications FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin());

CREATE TABLE IF NOT EXISTS public.institutional_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audience TEXT NOT NULL DEFAULT 'school' CHECK (audience IN ('school', 'college', 'both')),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  program_type TEXT,
  description TEXT,
  highlights TEXT[] DEFAULT '{}',
  image_url TEXT,
  cta_text TEXT,
  cta_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID,
  updated_by UUID
);
ALTER TABLE public.institutional_programs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "institutional_programs_public_read" ON public.institutional_programs;
CREATE POLICY "institutional_programs_public_read" ON public.institutional_programs FOR SELECT TO anon, authenticated USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "institutional_programs_authorized_admin_all" ON public.institutional_programs;
CREATE POLICY "institutional_programs_authorized_admin_all" ON public.institutional_programs FOR ALL TO authenticated USING (public.is_authorized_admin()) WITH CHECK (public.is_authorized_admin());

GRANT SELECT ON public.live_classes, public.learning_resources, public.careers, public.certifications, public.institutional_programs, public.course_batches, public.internship_batches TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.live_classes, public.learning_resources, public.careers, public.certifications, public.institutional_programs, public.course_batches, public.internship_batches TO authenticated, service_role;

