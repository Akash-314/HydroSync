-- =============================================================================
-- Migration: 20261212000001_platform_database_and_storage.sql
-- Description: Complete HydroSync Platform Database & Storage Foundation
--   - Extends services (+service_documents), team_members, gallery_items,
--     internship_programs, internship_batches, internship_applications,
--     user_profiles cleanly without dropping or deleting existing structures
--   - Adds training_programs, training_batches, training_enrollments,
--     internship_cycles, internship_enrollments, recorded_lectures,
--     live_sessions, notifications, notification_recipients, user_roles
--   - Configures dedicated Supabase Storage buckets & strict RLS policies
-- Project: HydroSync Innovations LLP
-- =============================================================================

-- Ensure shared timestamp trigger exists
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. USER ROLES & PROFILE EXTENSIONS
-- -----------------------------------------------------------------------------
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS institution_name TEXT,
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'learner' CHECK (role IN ('owner', 'manager', 'instructor', 'learner')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (email, role)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles (user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_email ON public.user_roles (LOWER(email));

CREATE OR REPLACE FUNCTION public.protect_user_roles_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_email TEXT := LOWER(TRIM(COALESCE(NEW.email, '')));
BEGIN
  NEW.email := v_email;

  IF v_email = 'akvines944@gmail.com' THEN
    NEW.role := 'owner';
    NEW.is_active := true;
    RETURN NEW;
  END IF;

  IF NEW.role IN ('owner', 'manager', 'instructor') THEN
    IF current_setting('app.internal_role_sync', true) IS DISTINCT FROM 'true'
       AND auth.role() <> 'service_role'
       AND NOT public.is_owner() THEN
      RAISE EXCEPTION 'Security violation: only the Owner can assign privileged roles.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_roles_write ON public.user_roles;
CREATE TRIGGER trg_protect_user_roles_write
  BEFORE INSERT OR UPDATE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_user_roles_write();

DROP TRIGGER IF EXISTS trg_user_roles_updated_at ON public.user_roles;
CREATE TRIGGER trg_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Backfill user_roles non-destructively from existing user_profiles
SELECT set_config('app.internal_role_sync', 'true', true);
INSERT INTO public.user_roles (user_id, email, role, is_active)
SELECT up.id, up.email, up.role, true
FROM public.user_profiles up
ON CONFLICT (email, role) DO UPDATE SET user_id = EXCLUDED.user_id;
SELECT set_config('app.internal_role_sync', 'false', true);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_roles_self_read" ON public.user_roles;
DROP POLICY IF EXISTS "user_roles_owner_all" ON public.user_roles;

CREATE POLICY "user_roles_self_read"
  ON public.user_roles FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR LOWER(TRIM(email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', '')))
  );

CREATE POLICY "user_roles_owner_all"
  ON public.user_roles FOR ALL TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

REVOKE ALL ON TABLE public.user_roles FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_roles TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. SERVICES & SERVICE DOCUMENTS (Downloadable PDF Attachments)
-- -----------------------------------------------------------------------------
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS primary_pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS service_code TEXT;

CREATE TABLE IF NOT EXISTS public.service_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT,
  file_url TEXT,
  storage_bucket TEXT DEFAULT 'service-pdfs',
  storage_path TEXT,
  file_size_bytes BIGINT CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  mime_type TEXT DEFAULT 'application/pdf',
  display_order INT NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_service_documents_service ON public.service_documents (service_id, display_order);

DROP TRIGGER IF EXISTS trg_service_documents_updated_at ON public.service_documents;
CREATE TRIGGER trg_service_documents_updated_at
  BEFORE UPDATE ON public.service_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.service_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_documents_public_read" ON public.service_documents;
DROP POLICY IF EXISTS "service_documents_admin_all" ON public.service_documents;

CREATE POLICY "service_documents_public_read"
  ON public.service_documents FOR SELECT TO anon, authenticated
  USING (
    is_published = true
    AND EXISTS (
      SELECT 1 FROM public.services s
      WHERE s.id = service_documents.service_id
        AND s.is_active = true
        AND s.status = 'published'
    )
  );

CREATE POLICY "service_documents_admin_all"
  ON public.service_documents FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

GRANT SELECT ON TABLE public.service_documents TO anon;
GRANT ALL ON TABLE public.service_documents TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. TEAM MEMBERS (Field-Level Visibility) & GALLERY ITEMS (Google Drive)
-- -----------------------------------------------------------------------------
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS photo_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS field_visibility JSONB NOT NULL DEFAULT '{"show_avatar":true,"show_role":true,"show_department":true,"show_bio":true,"show_skills":true,"show_linkedin":true,"show_social_links":true,"show_email":false,"show_phone":false}'::jsonb;

ALTER TABLE public.gallery_items
  ADD COLUMN IF NOT EXISTS thumbnail_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS destination_url TEXT,
  ADD COLUMN IF NOT EXISTS destination_type TEXT DEFAULT 'none' CHECK (destination_type IN ('google_drive', 'youtube', 'external', 'none')),
  ADD COLUMN IF NOT EXISTS destination_label TEXT,
  ADD COLUMN IF NOT EXISTS event_date DATE;

-- -----------------------------------------------------------------------------
-- 4. TRAINING PROGRAMS, BATCHES & ENROLLMENTS (Courses + School/College Continuous)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.training_programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  program_category TEXT NOT NULL DEFAULT 'course' CHECK (
    program_category IN ('course', 'school_continuous', 'college_continuous', 'workshop_series')
  ),
  legacy_course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  legacy_institutional_id UUID REFERENCES public.institutional_programs(id) ON DELETE SET NULL,
  subtitle TEXT,
  short_description TEXT,
  detailed_description TEXT,
  level TEXT,
  duration_label TEXT,
  delivery_mode TEXT,
  fee_inr NUMERIC(10, 2),
  cover_image_url TEXT,
  cover_storage_path TEXT,
  eligibility TEXT,
  prerequisites TEXT[] DEFAULT '{}',
  learning_outcomes TEXT[] DEFAULT '{}',
  technologies TEXT[] DEFAULT '{}',
  syllabus JSONB DEFAULT '[]'::jsonb,
  featured BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_training_programs_cat_status ON public.training_programs (program_category, status, display_order);

DROP TRIGGER IF EXISTS trg_training_programs_updated_at ON public.training_programs;
CREATE TRIGGER trg_training_programs_updated_at
  BEFORE UPDATE ON public.training_programs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.training_programs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "training_programs_public_read" ON public.training_programs;
DROP POLICY IF EXISTS "training_programs_admin_all" ON public.training_programs;

CREATE POLICY "training_programs_public_read"
  ON public.training_programs FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published');

CREATE POLICY "training_programs_admin_all"
  ON public.training_programs FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

GRANT SELECT ON TABLE public.training_programs TO anon;
GRANT ALL ON TABLE public.training_programs TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.training_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES public.training_programs(id) ON DELETE CASCADE,
  instructor_id UUID REFERENCES public.instructors(id) ON DELETE SET NULL,
  batch_name TEXT,
  batch_code TEXT,
  start_date DATE,
  end_date DATE,
  schedule_summary TEXT,
  learning_mode TEXT,
  capacity INT CHECK (capacity IS NULL OR capacity > 0),
  seats_filled INT NOT NULL DEFAULT 0,
  is_open BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_training_batches_program ON public.training_batches (program_id, is_open);
CREATE INDEX IF NOT EXISTS idx_training_batches_instructor ON public.training_batches (instructor_id);

DROP TRIGGER IF EXISTS trg_training_batches_updated_at ON public.training_batches;
CREATE TRIGGER trg_training_batches_updated_at
  BEFORE UPDATE ON public.training_batches
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.training_batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "training_batches_public_read" ON public.training_batches;
DROP POLICY IF EXISTS "training_batches_admin_all" ON public.training_batches;

CREATE POLICY "training_batches_public_read"
  ON public.training_batches FOR SELECT TO anon, authenticated
  USING (is_open = true);

CREATE POLICY "training_batches_admin_all"
  ON public.training_batches FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

GRANT SELECT ON TABLE public.training_batches TO anon;
GRANT ALL ON TABLE public.training_batches TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.training_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  program_id UUID NOT NULL REFERENCES public.training_programs(id) ON DELETE CASCADE,
  batch_id UUID REFERENCES public.training_batches(id) ON DELETE SET NULL,
  source_enquiry_id UUID REFERENCES public.course_enquiries(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'completed', 'withdrawn')),
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by_email TEXT,
  notes TEXT,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  completed_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (user_id, program_id)
);

CREATE INDEX IF NOT EXISTS idx_training_enrollments_user_status ON public.training_enrollments (user_id, status);
CREATE INDEX IF NOT EXISTS idx_training_enrollments_batch ON public.training_enrollments (batch_id);

DROP TRIGGER IF EXISTS trg_training_enrollments_updated_at ON public.training_enrollments;
CREATE TRIGGER trg_training_enrollments_updated_at
  BEFORE UPDATE ON public.training_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.training_enrollments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "training_enrollments_admin_all" ON public.training_enrollments;
DROP POLICY IF EXISTS "training_enrollments_self_read" ON public.training_enrollments;
DROP POLICY IF EXISTS "training_enrollments_instructor_read" ON public.training_enrollments;

CREATE POLICY "training_enrollments_admin_all"
  ON public.training_enrollments FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "training_enrollments_self_read"
  ON public.training_enrollments FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "training_enrollments_instructor_read"
  ON public.training_enrollments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.training_batches tb
      JOIN public.instructors inst ON inst.id = tb.instructor_id
      WHERE tb.id = training_enrollments.batch_id
        AND inst.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  );

REVOKE ALL ON TABLE public.training_enrollments FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.training_enrollments TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. INTERNSHIP CYCLES, EXTENDED PROGRAMS/BATCHES/APPLICATIONS & ENROLLMENTS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.internship_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  season TEXT NOT NULL CHECK (season IN ('summer', 'winter', 'spring', 'autumn', 'special')),
  cycle_year INT NOT NULL CHECK (cycle_year >= 2024 AND cycle_year <= 2100),
  description TEXT,
  start_date DATE,
  end_date DATE,
  application_open_date DATE,
  application_close_date DATE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'ongoing', 'completed', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_internship_cycles_season_year ON public.internship_cycles (season, cycle_year, is_published);

DROP TRIGGER IF EXISTS trg_internship_cycles_updated_at ON public.internship_cycles;
CREATE TRIGGER trg_internship_cycles_updated_at
  BEFORE UPDATE ON public.internship_cycles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.internship_cycles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "internship_cycles_public_read" ON public.internship_cycles;
DROP POLICY IF EXISTS "internship_cycles_admin_all" ON public.internship_cycles;

CREATE POLICY "internship_cycles_public_read"
  ON public.internship_cycles FOR SELECT TO anon, authenticated
  USING (is_published = true AND status <> 'draft' AND status <> 'archived');

CREATE POLICY "internship_cycles_admin_all"
  ON public.internship_cycles FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

GRANT SELECT ON TABLE public.internship_cycles TO anon;
GRANT ALL ON TABLE public.internship_cycles TO authenticated, service_role;

ALTER TABLE public.internship_programs
  ADD COLUMN IF NOT EXISTS cycle_id UUID REFERENCES public.internship_cycles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cover_storage_path TEXT;

ALTER TABLE public.internship_batches
  ADD COLUMN IF NOT EXISTS cycle_id UUID REFERENCES public.internship_cycles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS instructor_id UUID REFERENCES public.instructors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cycle_season TEXT CHECK (cycle_season IS NULL OR cycle_season IN ('summer', 'winter', 'spring', 'autumn', 'special')),
  ADD COLUMN IF NOT EXISTS cycle_year INT CHECK (cycle_year IS NULL OR (cycle_year >= 2024 AND cycle_year <= 2100));

CREATE INDEX IF NOT EXISTS idx_internship_batches_cycle ON public.internship_batches (cycle_id, cycle_season, cycle_year);

ALTER TABLE public.internship_applications
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS program_id UUID REFERENCES public.internship_programs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS batch_id UUID REFERENCES public.internship_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cycle_id UUID REFERENCES public.internship_cycles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS resume_storage_path TEXT;

CREATE INDEX IF NOT EXISTS idx_internship_apps_user_id ON public.internship_applications (user_id);

CREATE TABLE IF NOT EXISTS public.internship_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  program_id UUID NOT NULL REFERENCES public.internship_programs(id) ON DELETE CASCADE,
  cycle_id UUID REFERENCES public.internship_cycles(id) ON DELETE SET NULL,
  batch_id UUID REFERENCES public.internship_batches(id) ON DELETE SET NULL,
  application_id UUID REFERENCES public.internship_applications(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'completed', 'withdrawn')),
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by_email TEXT,
  notes TEXT,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  completed_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (user_id, program_id)
);

CREATE INDEX IF NOT EXISTS idx_internship_enrollments_user_status ON public.internship_enrollments (user_id, status);
CREATE INDEX IF NOT EXISTS idx_internship_enrollments_cycle ON public.internship_enrollments (cycle_id, batch_id);

DROP TRIGGER IF EXISTS trg_internship_enrollments_updated_at ON public.internship_enrollments;
CREATE TRIGGER trg_internship_enrollments_updated_at
  BEFORE UPDATE ON public.internship_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.internship_enrollments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "internship_enrollments_admin_all" ON public.internship_enrollments;
DROP POLICY IF EXISTS "internship_enrollments_self_read" ON public.internship_enrollments;
DROP POLICY IF EXISTS "internship_enrollments_instructor_read" ON public.internship_enrollments;

CREATE POLICY "internship_enrollments_admin_all"
  ON public.internship_enrollments FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "internship_enrollments_self_read"
  ON public.internship_enrollments FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "internship_enrollments_instructor_read"
  ON public.internship_enrollments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.instructor_assignments ia
      JOIN public.instructors inst ON inst.id = ia.instructor_id
      WHERE inst.is_active = true
        AND ia.is_active = true
        AND ia.internship_program_id = internship_enrollments.program_id
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  );

REVOKE ALL ON TABLE public.internship_enrollments FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.internship_enrollments TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. RECORDED LECTURES (Internship-Specific & Training Recordings)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.recorded_lectures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT,
  internship_program_id UUID REFERENCES public.internship_programs(id) ON DELETE CASCADE,
  internship_cycle_id UUID REFERENCES public.internship_cycles(id) ON DELETE SET NULL,
  internship_batch_id UUID REFERENCES public.internship_batches(id) ON DELETE SET NULL,
  training_program_id UUID REFERENCES public.training_programs(id) ON DELETE CASCADE,
  training_batch_id UUID REFERENCES public.training_batches(id) ON DELETE SET NULL,
  instructor_id UUID REFERENCES public.instructors(id) ON DELETE SET NULL,
  module_number INT DEFAULT 1,
  duration_minutes INT CHECK (duration_minutes IS NULL OR duration_minutes >= 1),
  video_url TEXT,
  resource_bucket TEXT DEFAULT 'lecture-resources',
  resource_path TEXT,
  resource_title TEXT,
  access_scope TEXT NOT NULL DEFAULT 'enrolled_only' CHECK (access_scope IN ('public_preview', 'enrolled_only')),
  display_order INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT chk_lecture_parent_program CHECK (
    internship_program_id IS NOT NULL OR training_program_id IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_recorded_lectures_internship ON public.recorded_lectures (internship_program_id, internship_cycle_id, display_order);
CREATE INDEX IF NOT EXISTS idx_recorded_lectures_training ON public.recorded_lectures (training_program_id, training_batch_id, display_order);

DROP TRIGGER IF EXISTS trg_recorded_lectures_updated_at ON public.recorded_lectures;
CREATE TRIGGER trg_recorded_lectures_updated_at
  BEFORE UPDATE ON public.recorded_lectures
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.recorded_lectures ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recorded_lectures_public_preview" ON public.recorded_lectures;
DROP POLICY IF EXISTS "recorded_lectures_participant_read" ON public.recorded_lectures;
DROP POLICY IF EXISTS "recorded_lectures_instructor_manage" ON public.recorded_lectures;
DROP POLICY IF EXISTS "recorded_lectures_admin_all" ON public.recorded_lectures;

CREATE POLICY "recorded_lectures_public_preview"
  ON public.recorded_lectures FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published' AND access_scope = 'public_preview');

CREATE POLICY "recorded_lectures_participant_read"
  ON public.recorded_lectures FOR SELECT TO authenticated
  USING (
    is_published = true
    AND status = 'published'
    AND (
      (internship_program_id IS NOT NULL AND (
        public.is_active_participant('internship', internship_program_id)
        OR EXISTS (
          SELECT 1 FROM public.internship_enrollments ie
          WHERE ie.user_id = auth.uid() AND ie.program_id = recorded_lectures.internship_program_id AND ie.status = 'active'
        )
      ))
      OR (training_program_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.training_enrollments te
        WHERE te.user_id = auth.uid() AND te.program_id = recorded_lectures.training_program_id AND te.status = 'active'
      ))
    )
  );

CREATE POLICY "recorded_lectures_instructor_manage"
  ON public.recorded_lectures FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.instructors inst
      WHERE inst.id = recorded_lectures.instructor_id
        AND inst.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  );

CREATE POLICY "recorded_lectures_admin_all"
  ON public.recorded_lectures FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

GRANT SELECT ON TABLE public.recorded_lectures TO anon;
GRANT ALL ON TABLE public.recorded_lectures TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 7. LIVE SESSIONS (Course/Batch Live Classes + Institutional Special Events)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.live_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  session_kind TEXT NOT NULL DEFAULT 'course_live' CHECK (
    session_kind IN ('course_live', 'batch_live', 'internship_live', 'institutional_continuous', 'special_live_event')
  ),
  description TEXT,
  thumbnail_url TEXT,
  thumbnail_storage_path TEXT,
  training_program_id UUID REFERENCES public.training_programs(id) ON DELETE SET NULL,
  training_batch_id UUID REFERENCES public.training_batches(id) ON DELETE SET NULL,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  course_batch_id UUID REFERENCES public.course_batches(id) ON DELETE SET NULL,
  internship_program_id UUID REFERENCES public.internship_programs(id) ON DELETE SET NULL,
  internship_batch_id UUID REFERENCES public.internship_batches(id) ON DELETE SET NULL,
  institutional_program_id UUID REFERENCES public.institutional_programs(id) ON DELETE SET NULL,
  institution_target TEXT,
  instructor_id UUID REFERENCES public.instructors(id) ON DELETE SET NULL,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  meeting_url TEXT,
  recording_url TEXT,
  visibility_scope TEXT NOT NULL DEFAULT 'enrolled_only' CHECK (
    visibility_scope IN ('public', 'enrolled_only', 'institution_private')
  ),
  session_status TEXT NOT NULL DEFAULT 'scheduled' CHECK (
    session_status IN ('scheduled', 'live', 'completed', 'cancelled')
  ),
  display_order INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_live_sessions_starts_at ON public.live_sessions (starts_at, session_status);
CREATE INDEX IF NOT EXISTS idx_live_sessions_training ON public.live_sessions (training_program_id, training_batch_id);
CREATE INDEX IF NOT EXISTS idx_live_sessions_internship ON public.live_sessions (internship_program_id, internship_batch_id);
CREATE INDEX IF NOT EXISTS idx_live_sessions_instructor ON public.live_sessions (instructor_id);

DROP TRIGGER IF EXISTS trg_live_sessions_updated_at ON public.live_sessions;
CREATE TRIGGER trg_live_sessions_updated_at
  BEFORE UPDATE ON public.live_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "live_sessions_public_read" ON public.live_sessions;
DROP POLICY IF EXISTS "live_sessions_participant_read" ON public.live_sessions;
DROP POLICY IF EXISTS "live_sessions_instructor_read_update" ON public.live_sessions;
DROP POLICY IF EXISTS "live_sessions_instructor_update" ON public.live_sessions;
DROP POLICY IF EXISTS "live_sessions_admin_all" ON public.live_sessions;

CREATE POLICY "live_sessions_public_read"
  ON public.live_sessions FOR SELECT TO anon, authenticated
  USING (is_published = true AND status = 'published' AND visibility_scope = 'public');

CREATE POLICY "live_sessions_participant_read"
  ON public.live_sessions FOR SELECT TO authenticated
  USING (
    is_published = true
    AND status = 'published'
    AND (
      (course_id IS NOT NULL AND public.is_active_participant('course', course_id))
      OR (internship_program_id IS NOT NULL AND (
        public.is_active_participant('internship', internship_program_id)
        OR EXISTS (
          SELECT 1 FROM public.internship_enrollments ie
          WHERE ie.user_id = auth.uid() AND ie.program_id = live_sessions.internship_program_id AND ie.status = 'active'
        )
      ))
      OR (institutional_program_id IS NOT NULL AND public.is_active_participant('institutional_program', institutional_program_id))
      OR (training_program_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.training_enrollments te
        WHERE te.user_id = auth.uid() AND te.program_id = live_sessions.training_program_id AND te.status = 'active'
      ))
    )
  );

CREATE POLICY "live_sessions_instructor_read_update"
  ON public.live_sessions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.instructors inst
      WHERE inst.id = live_sessions.instructor_id
        AND inst.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  );

CREATE POLICY "live_sessions_instructor_update"
  ON public.live_sessions FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.instructors inst
      WHERE inst.id = live_sessions.instructor_id
        AND inst.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.instructors inst
      WHERE inst.id = live_sessions.instructor_id
        AND inst.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  );

CREATE POLICY "live_sessions_admin_all"
  ON public.live_sessions FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

GRANT SELECT ON TABLE public.live_sessions TO anon;
GRANT ALL ON TABLE public.live_sessions TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 8. PARTICIPANT-ONLY NOTIFICATIONS & RECIPIENT TRACKING
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 2),
  category TEXT NOT NULL DEFAULT 'announcement' CHECK (
    category IN ('live_session', 'recorded_lecture', 'schedule_change', 'internship_cycle', 'institutional_event', 'announcement')
  ),
  target_scope TEXT NOT NULL CHECK (
    target_scope IN ('training_program', 'training_batch', 'internship_program', 'internship_cycle', 'internship_batch', 'live_session', 'direct_participant')
  ),
  target_id UUID,
  action_url TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.notification_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE (notification_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_notifications_scope ON public.notifications (target_scope, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_recipients_user ON public.notification_recipients (user_id, is_read, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notifications_admin_all" ON public.notifications;
DROP POLICY IF EXISTS "notifications_recipient_read" ON public.notifications;

CREATE POLICY "notifications_admin_all"
  ON public.notifications FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "notifications_recipient_read"
  ON public.notifications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.notification_recipients nr
      WHERE nr.notification_id = notifications.id
        AND nr.user_id = auth.uid()
    )
  );

REVOKE ALL ON TABLE public.notifications FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notifications TO authenticated, service_role;

ALTER TABLE public.notification_recipients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notification_recipients_admin_all" ON public.notification_recipients;
DROP POLICY IF EXISTS "notification_recipients_self_read" ON public.notification_recipients;
DROP POLICY IF EXISTS "notification_recipients_self_mark_read" ON public.notification_recipients;

CREATE POLICY "notification_recipients_admin_all"
  ON public.notification_recipients FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "notification_recipients_self_read"
  ON public.notification_recipients FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "notification_recipients_self_mark_read"
  ON public.notification_recipients FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

REVOKE ALL ON TABLE public.notification_recipients FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_recipients TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 9. SUPABASE STORAGE BUCKETS & ACCESS POLICIES
--    Exact 7 purpose-built buckets (+ existing public-assets & project-media preserved)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'service-pdfs',
    'service-pdfs',
    true,
    20971520, -- 20 MB
    ARRAY['application/pdf']
  ),
  (
    'team-photos',
    'team-photos',
    true,
    10485760, -- 10 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'gallery',
    'gallery',
    true,
    26214400, -- 25 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'program-media',
    'program-media',
    true,
    26214400, -- 25 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'application/pdf']
  ),
  (
    'lecture-resources',
    'lecture-resources',
    false, -- PRIVATE: accessible to enrolled active participants & staff only
    52428800, -- 50 MB
    ARRAY[
      'application/pdf',
      'application/zip',
      'application/x-zip-compressed',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain'
    ]
  ),
  (
    'live-session-thumbnails',
    'live-session-thumbnails',
    true,
    10485760, -- 10 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'application-attachments',
    'application-attachments',
    false, -- PRIVATE: resumes & application attachments
    10485760, -- 10 MB
    ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/x-zip-compressed']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read access ONLY for intentionally public buckets
DROP POLICY IF EXISTS "public_read_public_buckets" ON storage.objects;
CREATE POLICY "public_read_public_buckets"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id IN (
      'service-pdfs',
      'team-photos',
      'gallery',
      'program-media',
      'live-session-thumbnails',
      'public-assets',
      'project-media'
    )
  );

-- Private bucket 'lecture-resources': read only for Owner/Manager, active Instructor, or active enrolled participant
DROP POLICY IF EXISTS "lecture_resources_enrolled_read" ON storage.objects;
CREATE POLICY "lecture_resources_enrolled_read"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'lecture-resources'
    AND (
      public.is_authorized_admin()
      OR public.is_instructor()
      OR EXISTS (SELECT 1 FROM public.enrollments e WHERE e.user_id = auth.uid() AND e.status = 'active')
      OR EXISTS (SELECT 1 FROM public.training_enrollments te WHERE te.user_id = auth.uid() AND te.status = 'active')
      OR EXISTS (SELECT 1 FROM public.internship_enrollments ie WHERE ie.user_id = auth.uid() AND ie.status = 'active')
    )
  );

-- Private bucket 'application-attachments': upload allowed on submission; read strictly Admin/Owner
DROP POLICY IF EXISTS "allow_applicant_upload_attachments" ON storage.objects;
CREATE POLICY "allow_applicant_upload_attachments"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'application-attachments'
    AND (storage.extension(name) IN ('pdf', 'doc', 'docx', 'zip'))
  );

DROP POLICY IF EXISTS "allow_admin_read_attachments" ON storage.objects;
CREATE POLICY "allow_admin_read_attachments"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'application-attachments'
    AND public.is_authorized_admin()
  );

-- Admin & Manager full storage write access on managed buckets
DROP POLICY IF EXISTS "allow_admin_manage_all_storage" ON storage.objects;
CREATE POLICY "allow_admin_manage_all_storage"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());
