-- =============================================================================
-- HYDROSYNC INNOVATIONS LLP — COURSES, BATCHES, INSTRUCTORS & TRAINING SYNC
-- Migration: 20261216000000_courses_training_sync.sql
-- Safe additive schema enhancements linking courses <-> training_programs,
-- course_batches <-> training_batches, batch-level instructor assignments,
-- and course_enquiries -> training_enrollments traceability.
-- =============================================================================

-- 1. Extend course_batches with instructor assignment, batch lifecycle status,
--    and explicit 1-to-1 link to training_batches
ALTER TABLE public.course_batches
  ADD COLUMN IF NOT EXISTS instructor_id UUID REFERENCES public.instructors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
  ADD COLUMN IF NOT EXISTS training_batch_id UUID REFERENCES public.training_batches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_course_batches_instructor ON public.course_batches (instructor_id);
CREATE INDEX IF NOT EXISTS idx_course_batches_training_batch ON public.course_batches (training_batch_id);

-- 2. Extend training_batches with optional legacy_course_batch_id & enrollment deadline
ALTER TABLE public.training_batches
  ADD COLUMN IF NOT EXISTS legacy_course_batch_id UUID REFERENCES public.course_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS enrollment_close_date DATE;

CREATE INDEX IF NOT EXISTS idx_training_batches_legacy_batch ON public.training_batches (legacy_course_batch_id);

-- 3. Extend instructor_assignments to support batch-level course assignments
--    and training_programs / training_batches references
ALTER TABLE public.instructor_assignments
  ADD COLUMN IF NOT EXISTS course_batch_id UUID REFERENCES public.course_batches(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS training_program_id UUID REFERENCES public.training_programs(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS training_batch_id UUID REFERENCES public.training_batches(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_instructor_assignments_course_batch ON public.instructor_assignments (course_batch_id);
CREATE INDEX IF NOT EXISTS idx_instructor_assignments_training_program ON public.instructor_assignments (training_program_id);
CREATE INDEX IF NOT EXISTS idx_instructor_assignments_training_batch ON public.instructor_assignments (training_batch_id);

-- 4. Extend course_enquiries with explicit nullable course & batch linkage
ALTER TABLE public.course_enquiries
  ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS course_batch_id UUID REFERENCES public.course_batches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_course_enquiries_course ON public.course_enquiries (course_id);
CREATE INDEX IF NOT EXISTS idx_course_enquiries_batch ON public.course_enquiries (course_batch_id);

-- 5. Ensure course_batches & courses allow instructors assigned to see them via RLS,
--    and allow instructors assigned at course/program level OR batch level to read
--    participant training_enrollments cleanly.
DROP POLICY IF EXISTS "training_enrollments_instructor_program_read" ON public.training_enrollments;
CREATE POLICY "training_enrollments_instructor_program_read"
  ON public.training_enrollments
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.training_programs tp
      JOIN public.instructor_assignments ia ON (
        ia.training_program_id = tp.id
        OR (tp.legacy_course_id IS NOT NULL AND ia.course_id = tp.legacy_course_id)
      )
      JOIN public.instructors inst ON inst.id = ia.instructor_id
      WHERE tp.id = training_enrollments.program_id
        AND ia.is_active = true
        AND inst.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  );

DROP POLICY IF EXISTS "training_batches_instructor_read" ON public.training_batches;
CREATE POLICY "training_batches_instructor_read"
  ON public.training_batches
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.instructors inst
      WHERE inst.id = training_batches.instructor_id
        AND inst.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
    )
  );
