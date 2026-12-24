-- =============================================================================
-- HYDROSYNC INNOVATIONS LLP — SCHOOL & COLLEGE CONTINUOUS LEARNING SYSTEM
-- Migration: 20261216000002_school_college_continuous_learning.sql
-- Safe additive schema enhancements for:
--   1. Registered Partner Institutions (Schools & Colleges)
--   2. Continuous Learning fields on institutional_programs (no seasonal cycles)
--   3. Institution association on enrollments & training_enrollments
--   4. Institutional Special Events inside shared live_sessions & notifications
-- =============================================================================

-- 1. Registered Partner Institutions (Schools & Colleges)
CREATE TABLE IF NOT EXISTS public.institutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  institution_type TEXT NOT NULL DEFAULT 'college' CHECK (
    institution_type IN ('school', 'college', 'university', 'polytechnic')
  ),
  city TEXT,
  state TEXT,
  contact_person TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  website_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_institutions_type_status ON public.institutions (institution_type, status, name);

DROP TRIGGER IF EXISTS trg_institutions_updated_at ON public.institutions;
CREATE TRIGGER trg_institutions_updated_at
  BEFORE UPDATE ON public.institutions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "institutions_admin_all" ON public.institutions;
DROP POLICY IF EXISTS "institutions_instructor_read" ON public.institutions;

CREATE POLICY "institutions_admin_all"
  ON public.institutions FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "institutions_instructor_read"
  ON public.institutions FOR SELECT TO authenticated
  USING (public.is_instructor());

REVOKE ALL ON TABLE public.institutions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.institutions TO authenticated, service_role;

-- 2. Extend institutional_programs for continuous learning metadata
ALTER TABLE public.institutional_programs
  ADD COLUMN IF NOT EXISTS technologies TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS learning_areas TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS workshop_info TEXT,
  ADD COLUMN IF NOT EXISTS is_continuous BOOLEAN NOT NULL DEFAULT true;

-- 3. Associate participants' enrollments with their registered institution
ALTER TABLE public.enrollments
  ADD COLUMN IF NOT EXISTS institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS institution_name TEXT;

ALTER TABLE public.training_enrollments
  ADD COLUMN IF NOT EXISTS institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS institution_name TEXT;

CREATE INDEX IF NOT EXISTS idx_enrollments_institution ON public.enrollments (institution_id);
CREATE INDEX IF NOT EXISTS idx_training_enrollments_institution ON public.training_enrollments (institution_id);

-- 4. Allow institutional_program scope inside shared notifications & allow
--    authorized instructors to create/update their own assigned special events
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_target_scope_check;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_target_scope_check CHECK (
    target_scope IN (
      'training_program',
      'training_batch',
      'institutional_program',
      'internship_program',
      'internship_cycle',
      'internship_batch',
      'live_session',
      'direct_participant'
    )
  );

-- Allow instructors assigned to an institutional program to schedule special_live_event rows
DROP POLICY IF EXISTS "live_sessions_instructor_insert" ON public.live_sessions;
CREATE POLICY "live_sessions_instructor_insert"
  ON public.live_sessions FOR INSERT TO authenticated
  WITH CHECK (
    public.is_instructor()
    AND session_kind = 'special_live_event'
    AND institutional_program_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.instructor_assignments ia
      JOIN public.instructors inst ON inst.id = ia.instructor_id
      WHERE inst.is_active = true
        AND ia.is_active = true
        AND ia.institutional_program_id = live_sessions.institutional_program_id
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  );
