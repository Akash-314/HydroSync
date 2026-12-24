-- =============================================================================
-- HYDROSYNC INNOVATIONS LLP — LIVE CLASS SCHEDULING SYSTEM
-- Migration: 20261216000003_live_class_scheduling.sql
-- Safe additive schema enhancements for:
--   1. Unified live_sessions fields: session_category, meeting_password,
--      additional_instructions, last_notified_hash
--   2. Audit log table: live_session_history (tracks rescheduling & cancellations)
--   3. Safe public summary view without Zoom URL/password exposure
--   4. Batch-scoped participant RLS + Instructor insert/update policies
-- =============================================================================

-- 1. Extend live_sessions with session_category, Zoom password, instructions & dedup hash
ALTER TABLE public.live_sessions
  ADD COLUMN IF NOT EXISTS session_category TEXT NOT NULL DEFAULT 'regular_training_class' CHECK (
    session_category IN ('regular_training_class', 'school_special_event', 'college_special_event')
  ),
  ADD COLUMN IF NOT EXISTS meeting_password TEXT,
  ADD COLUMN IF NOT EXISTS additional_instructions TEXT,
  ADD COLUMN IF NOT EXISTS last_notified_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_live_sessions_category_status
  ON public.live_sessions (session_category, status, session_status, starts_at);

-- 2. Audit history for live session updates, rescheduling & cancellations
CREATE TABLE IF NOT EXISTS public.live_session_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('created', 'published', 'rescheduled', 'cancelled', 'completed', 'updated')),
  previous_starts_at TIMESTAMPTZ,
  previous_ends_at TIMESTAMPTZ,
  previous_timezone TEXT,
  previous_session_status TEXT,
  previous_status TEXT,
  new_starts_at TIMESTAMPTZ,
  new_ends_at TIMESTAMPTZ,
  new_timezone TEXT,
  new_session_status TEXT,
  new_status TEXT,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_email TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_live_session_history_session
  ON public.live_session_history (session_id, created_at DESC);

ALTER TABLE public.live_session_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "live_session_history_admin_all" ON public.live_session_history;
DROP POLICY IF EXISTS "live_session_history_instructor_read" ON public.live_session_history;

CREATE POLICY "live_session_history_admin_all"
  ON public.live_session_history FOR ALL TO authenticated
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "live_session_history_instructor_read"
  ON public.live_session_history FOR SELECT TO authenticated
  USING (public.is_instructor());

REVOKE ALL ON TABLE public.live_session_history FROM anon;
GRANT SELECT, INSERT ON TABLE public.live_session_history TO authenticated, service_role;

-- 3. Protect Zoom URL & Meeting Password from anonymous/public SELECTs:
--    Revoke direct anon SELECT on base live_sessions and expose safe public view
--    without meeting_url or meeting_password.
REVOKE SELECT ON TABLE public.live_sessions FROM anon;

CREATE OR REPLACE VIEW public.live_sessions_public AS
SELECT
  id,
  slug,
  title,
  session_kind,
  session_category,
  description,
  thumbnail_url,
  training_program_id,
  training_batch_id,
  course_id,
  course_batch_id,
  institutional_program_id,
  institution_target,
  instructor_id,
  starts_at,
  ends_at,
  timezone,
  visibility_scope,
  session_status,
  display_order,
  status,
  is_published,
  created_at,
  updated_at
FROM public.live_sessions
WHERE is_published = true
  AND status = 'published'
  AND visibility_scope = 'public'
  AND session_kind <> 'internship_live';

GRANT SELECT ON TABLE public.live_sessions_public TO anon, authenticated;

-- 4. Tighten live_sessions_participant_read for batch-scoped course/training enrollments
DROP POLICY IF EXISTS "live_sessions_participant_read" ON public.live_sessions;
CREATE POLICY "live_sessions_participant_read"
  ON public.live_sessions FOR SELECT TO authenticated
  USING (
    is_published = true
    AND status = 'published'
    AND session_kind <> 'internship_live'
    AND (
      (
        training_program_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.training_enrollments te
          WHERE te.user_id = auth.uid()
            AND te.program_id = live_sessions.training_program_id
            AND te.status = 'active'
            AND (live_sessions.training_batch_id IS NULL OR te.batch_id = live_sessions.training_batch_id)
        )
      )
      OR (
        course_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.enrollments e
          WHERE e.user_id = auth.uid()
            AND e.program_type = 'course'
            AND e.course_id = live_sessions.course_id
            AND e.status = 'active'
            AND (live_sessions.course_batch_id IS NULL OR e.course_batch_id = live_sessions.course_batch_id)
        )
      )
      OR (
        institutional_program_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.enrollments e
          WHERE e.user_id = auth.uid()
            AND e.program_type = 'institutional_program'
            AND e.institutional_program_id = live_sessions.institutional_program_id
            AND e.status = 'active'
        )
      )
    )
  );

-- 5. Allow authorized instructors assigned to courses/batches/institutional programs
--    to insert and manage live_sessions for their assigned programs
DROP POLICY IF EXISTS "live_sessions_instructor_insert" ON public.live_sessions;
CREATE POLICY "live_sessions_instructor_insert"
  ON public.live_sessions FOR INSERT TO authenticated
  WITH CHECK (
    public.is_instructor()
    AND session_kind <> 'internship_live'
    AND EXISTS (
      SELECT 1
      FROM public.instructors inst
      WHERE inst.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
        AND (
          EXISTS (
            SELECT 1 FROM public.instructor_assignments ia
            WHERE ia.instructor_id = inst.id
              AND ia.is_active = true
              AND (
                (live_sessions.course_id IS NOT NULL AND ia.course_id = live_sessions.course_id)
                OR (live_sessions.institutional_program_id IS NOT NULL AND ia.institutional_program_id = live_sessions.institutional_program_id)
              )
          )
          OR EXISTS (
            SELECT 1 FROM public.training_batches tb
            WHERE tb.instructor_id = inst.id
              AND live_sessions.training_batch_id IS NOT NULL
              AND tb.id = live_sessions.training_batch_id
          )
        )
    )
  );
