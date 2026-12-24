-- =============================================================================
-- Migration: 20261210000001_minimal_content_cms_schema.sql
-- Description: Minimal Content Architecture & Template-Driven Optional-Field Schema
--              - Allows NULL / empty optional fields across all CMS tables
--              - Standardizes draft/published/archived lifecycle & audit metadata
--              - Adds live_classes, learning_resources, careers, certifications,
--                institutional_programs, course_batches, and internship_batches
--              - Locks write/draft reads strictly to public.is_authorized_admin()
-- Project: HydroSync Innovations LLP
-- =============================================================================

-- Ensure is_authorized_admin() exists even if run independently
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
-- 1. COURSES: Optional Fields & Template Columns
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 2. INTERNSHIP PROGRAMS: Optional Fields & Application Configuration
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 3. COURSE & INTERNSHIP BATCHES (Normalized Optional Fields)
-- -----------------------------------------------------------------------------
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

ALTER TABLE public.course_batches
  ALTER COLUMN batch_name DROP NOT NULL,
  ALTER COLUMN batch_code DROP NOT NULL,
  ALTER COLUMN start_date DROP NOT NULL,
  ALTER COLUMN learning_mode DROP NOT NULL,
  ALTER COLUMN capacity DROP NOT NULL;

ALTER TABLE public.course_batches DROP CONSTRAINT IF EXISTS course_batches_learning_mode_check;
ALTER TABLE public.course_batches DROP CONSTRAINT IF EXISTS course_batches_capacity_check;

ALTER TABLE public.course_batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "course_batches_public_read" ON public.course_batches;
CREATE POLICY "course_batches_public_read"
  ON public.course_batches FOR SELECT TO anon, authenticated
  USING (is_open = true);
DROP POLICY IF EXISTS "course_batches_authorized_admin_all" ON public.course_batches;
CREATE POLICY "course_batches_authorized_admin_all"
  ON public.course_batches FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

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

ALTER TABLE public.internship_batches
  ALTER COLUMN batch_name DROP NOT NULL,
  ALTER COLUMN batch_code DROP NOT NULL,
  ALTER COLUMN start_date DROP NOT NULL,
  ALTER COLUMN mode DROP NOT NULL,
  ALTER COLUMN capacity DROP NOT NULL;

ALTER TABLE public.internship_batches DROP CONSTRAINT IF EXISTS internship_batches_mode_check;
ALTER TABLE public.internship_batches DROP CONSTRAINT IF EXISTS internship_batches_capacity_check;
ALTER TABLE public.internship_batches
  ADD COLUMN IF NOT EXISTS schedule TEXT;

ALTER TABLE public.internship_batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "internship_batches_public_read" ON public.internship_batches;
CREATE POLICY "internship_batches_public_read"
  ON public.internship_batches FOR SELECT TO anon, authenticated
  USING (is_active = true);
DROP POLICY IF EXISTS "internship_batches_authorized_admin_all" ON public.internship_batches;
CREATE POLICY "internship_batches_authorized_admin_all"
  ON public.internship_batches FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- -----------------------------------------------------------------------------
-- 4. SERVICES, EVENTS, PROJECTS, TEAM, GALLERY, BLOG, TESTIMONIALS, PARTNERS, FAQS
-- -----------------------------------------------------------------------------
-- Services
ALTER TABLE public.services
  ALTER COLUMN category DROP NOT NULL,
  ALTER COLUMN summary DROP NOT NULL;
ALTER TABLE public.services DROP CONSTRAINT IF EXISTS services_category_check;
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS features TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS deliverables TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS technologies TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS specifications JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS cta_text TEXT,
  ADD COLUMN IF NOT EXISTS cta_url TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "services_public_read" ON public.services;
CREATE POLICY "services_public_read"
  ON public.services FOR SELECT TO anon, authenticated
  USING (is_active = true AND status = 'published');

-- Events
ALTER TABLE public.events
  ALTER COLUMN event_type DROP NOT NULL,
  ALTER COLUMN start_date DROP NOT NULL,
  ALTER COLUMN venue DROP NOT NULL,
  ALTER COLUMN mode DROP NOT NULL,
  ALTER COLUMN description DROP NOT NULL,
  ALTER COLUMN max_seats DROP NOT NULL;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_event_type_check;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_mode_check;
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS event_time TEXT,
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
  ADD COLUMN IF NOT EXISTS registration_link TEXT,
  ADD COLUMN IF NOT EXISTS registration_deadline DATE,
  ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS gallery_urls TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "events_public_read" ON public.events;
CREATE POLICY "events_public_read"
  ON public.events FOR SELECT TO anon, authenticated
  USING (is_open = true AND status = 'published');

-- Projects
ALTER TABLE public.projects
  ALTER COLUMN category DROP NOT NULL,
  ALTER COLUMN problem_statement DROP NOT NULL,
  ALTER COLUMN technical_solution DROP NOT NULL;
ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_category_check;
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS features TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS documentation_url TEXT,
  ADD COLUMN IF NOT EXISTS github_url TEXT,
  ADD COLUMN IF NOT EXISTS outcomes TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "projects_public_read" ON public.projects;
CREATE POLICY "projects_public_read"
  ON public.projects FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');

-- Team Members
ALTER TABLE public.team_members
  ALTER COLUMN role DROP NOT NULL,
  ALTER COLUMN department DROP NOT NULL;
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS skills TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "team_members_public_read" ON public.team_members;
CREATE POLICY "team_members_public_read"
  ON public.team_members FOR SELECT TO anon, authenticated
  USING (is_active = true AND status = 'published');

-- Gallery Items
ALTER TABLE public.gallery_items
  ALTER COLUMN category DROP NOT NULL,
  ALTER COLUMN image_url DROP NOT NULL;
ALTER TABLE public.gallery_items
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS alt_text TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "Allow public read published gallery items" ON public.gallery_items;
CREATE POLICY "Allow public read published gallery items"
  ON public.gallery_items FOR SELECT TO anon, authenticated
  USING (is_published = TRUE AND status = 'published');

-- Blog Posts (ensure table exists & optional fields are nullable for Drafts)
CREATE TABLE IF NOT EXISTS public.blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT,
  cover_image_url TEXT,
  author_name TEXT,
  category TEXT,
  tags TEXT[] DEFAULT '{}',
  attachments JSONB DEFAULT '[]'::jsonb,
  read_time_minutes INT,
  seo_title TEXT,
  seo_description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);
ALTER TABLE public.blog_posts
  ALTER COLUMN excerpt DROP NOT NULL,
  ALTER COLUMN content DROP NOT NULL,
  ALTER COLUMN author_name DROP NOT NULL,
  ALTER COLUMN category DROP NOT NULL,
  ALTER COLUMN read_time_minutes DROP NOT NULL;
ALTER TABLE public.blog_posts
  ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "blog_posts_public_read" ON public.blog_posts;
CREATE POLICY "blog_posts_public_read"
  ON public.blog_posts FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');

-- Testimonials
ALTER TABLE public.testimonials
  ALTER COLUMN author_title DROP NOT NULL,
  ALTER COLUMN organization DROP NOT NULL,
  ALTER COLUMN rating DROP NOT NULL;
ALTER TABLE public.testimonials
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS display_order INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "testimonials_public_read" ON public.testimonials;
CREATE POLICY "testimonials_public_read"
  ON public.testimonials FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');

-- Partners
ALTER TABLE public.partners
  ALTER COLUMN partner_type DROP NOT NULL;
ALTER TABLE public.partners DROP CONSTRAINT IF EXISTS partners_partner_type_check;
ALTER TABLE public.partners
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "partners_public_read" ON public.partners;
CREATE POLICY "partners_public_read"
  ON public.partners FOR SELECT TO anon, authenticated
  USING (is_active = true AND status = 'published');

-- FAQs
ALTER TABLE public.faqs
  ALTER COLUMN category DROP NOT NULL;
ALTER TABLE public.faqs DROP CONSTRAINT IF EXISTS faqs_category_check;
ALTER TABLE public.faqs
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "faqs_public_read" ON public.faqs;
CREATE POLICY "faqs_public_read"
  ON public.faqs FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');

-- -----------------------------------------------------------------------------
-- 5. NEW TYPED CMS ENTITIES (Live Classes, Learning Resources, Careers,
--    Certifications, Institutional Programs)
-- -----------------------------------------------------------------------------

-- Live Classes
CREATE TABLE IF NOT EXISTS public.live_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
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
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_live_classes_status ON public.live_classes(status, display_order);
ALTER TABLE public.live_classes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "live_classes_public_read" ON public.live_classes;
CREATE POLICY "live_classes_public_read"
  ON public.live_classes FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "live_classes_authorized_admin_all" ON public.live_classes;
CREATE POLICY "live_classes_authorized_admin_all"
  ON public.live_classes FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Learning Resources
CREATE TABLE IF NOT EXISTS public.learning_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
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
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_learning_resources_status ON public.learning_resources(status, display_order);
ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "learning_resources_public_read" ON public.learning_resources;
CREATE POLICY "learning_resources_public_read"
  ON public.learning_resources FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "learning_resources_authorized_admin_all" ON public.learning_resources;
CREATE POLICY "learning_resources_authorized_admin_all"
  ON public.learning_resources FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Careers (Open Positions)
CREATE TABLE IF NOT EXISTS public.careers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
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
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_careers_status ON public.careers(status, display_order);
ALTER TABLE public.careers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "careers_public_read" ON public.careers;
CREATE POLICY "careers_public_read"
  ON public.careers FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "careers_authorized_admin_all" ON public.careers;
CREATE POLICY "careers_authorized_admin_all"
  ON public.careers FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Certifications & Recognition
CREATE TABLE IF NOT EXISTS public.certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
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
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_certifications_status ON public.certifications(status, display_order);
ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "certifications_public_read" ON public.certifications;
CREATE POLICY "certifications_public_read"
  ON public.certifications FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "certifications_authorized_admin_all" ON public.certifications;
CREATE POLICY "certifications_authorized_admin_all"
  ON public.certifications FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Institutional Programs (Schools & Colleges)
CREATE TABLE IF NOT EXISTS public.institutional_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audience TEXT NOT NULL DEFAULT 'school' CHECK (audience IN ('school', 'college', 'both')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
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
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_institutional_programs_status ON public.institutional_programs(audience, status, display_order);
ALTER TABLE public.institutional_programs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "institutional_programs_public_read" ON public.institutional_programs;
CREATE POLICY "institutional_programs_public_read"
  ON public.institutional_programs FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');
DROP POLICY IF EXISTS "institutional_programs_authorized_admin_all" ON public.institutional_programs;
CREATE POLICY "institutional_programs_authorized_admin_all"
  ON public.institutional_programs FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Grants for new/updated tables
GRANT SELECT ON public.live_classes, public.learning_resources, public.careers, public.certifications, public.institutional_programs, public.course_batches, public.internship_batches TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.live_classes, public.learning_resources, public.careers, public.certifications, public.institutional_programs, public.course_batches, public.internship_batches TO authenticated, service_role;
