-- =============================================================================
-- HYDROSYNC INNOVATIONS LLP — SEASONAL INTERNSHIP CYCLES, ENROLLMENTS & RECORDED LECTURES
-- Migration: 20261216000001_internship_system_refinement.sql
-- Safe additive schema & RLS refinements for Summer/Winter Internship Cycles,
-- batch-scoped recorded lectures with thumbnails, and application status tracking.
-- =============================================================================

-- 1. Index internship_programs by cycle_id
CREATE INDEX IF NOT EXISTS idx_internship_programs_cycle
  ON public.internship_programs (cycle_id, status, display_order);

-- 2. Add thumbnail support to recorded_lectures
ALTER TABLE public.recorded_lectures
  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS thumbnail_storage_path TEXT;

-- 3. Tighten recorded_lectures RLS so internship recordings strictly enforce:
--    - Active enrollment (`status = 'active'`) in the associated program
--    - If the lecture is tied to a specific batch, the intern MUST belong to that batch
DROP POLICY IF EXISTS "recorded_lectures_participant_read" ON public.recorded_lectures;
CREATE POLICY "recorded_lectures_participant_read"
  ON public.recorded_lectures FOR SELECT TO authenticated
  USING (
    is_published = true
    AND status = 'published'
    AND (
      (
        internship_program_id IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.internship_enrollments ie
          WHERE ie.user_id = auth.uid()
            AND ie.program_id = recorded_lectures.internship_program_id
            AND ie.status = 'active'
            AND (
              recorded_lectures.internship_batch_id IS NULL
              OR ie.batch_id = recorded_lectures.internship_batch_id
            )
        )
      )
      OR (
        training_program_id IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.training_enrollments te
          WHERE te.user_id = auth.uid()
            AND te.program_id = recorded_lectures.training_program_id
            AND te.status = 'active'
            AND (
              recorded_lectures.training_batch_id IS NULL
              OR te.batch_id = recorded_lectures.training_batch_id
            )
        )
      )
    )
  );

-- Allow instructors assigned to an internship program or batch to read their lectures
DROP POLICY IF EXISTS "recorded_lectures_instructor_manage" ON public.recorded_lectures;
CREATE POLICY "recorded_lectures_instructor_manage"
  ON public.recorded_lectures FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.instructors inst
      WHERE inst.is_active = true
        AND (inst.user_id = auth.uid() OR LOWER(TRIM(inst.email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', ''))))
        AND (
          inst.id = recorded_lectures.instructor_id
          OR EXISTS (
            SELECT 1 FROM public.instructor_assignments ia
            WHERE ia.instructor_id = inst.id
              AND ia.is_active = true
              AND ia.internship_program_id = recorded_lectures.internship_program_id
          )
          OR EXISTS (
            SELECT 1 FROM public.internship_batches ib
            WHERE ib.id = recorded_lectures.internship_batch_id
              AND ib.instructor_id = inst.id
          )
        )
    )
  );

-- 4. Index application_status_history for per-application timelines
CREATE INDEX IF NOT EXISTS idx_app_status_history_lookup
  ON public.application_status_history (application_type, application_id, created_at DESC);
