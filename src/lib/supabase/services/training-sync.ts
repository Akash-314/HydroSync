/**
 * HydroSync Innovations LLP — Courses <-> Training Programs/Batches/Enrollments Sync
 *
 * Keeps `courses` / `course_batches` synchronized with normalized
 * `training_programs` / `training_batches` / `training_enrollments` tables.
 * Handles both extended schema columns (post-20261216 migration) and base
 * schema columns gracefully without crashing.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  CourseBatchRow,
  CourseRow,
  Database,
  EnrollmentStatus,
  InstitutionalProgramRow,
  InternshipEnrollmentRow,
  TrainingBatchRow,
  TrainingEnrollmentRow,
  TrainingProgramRow,
} from '../types';

type DbClient = SupabaseClient<Database>;

export async function syncCourseToTrainingProgram(
  client: DbClient,
  course: CourseRow,
  actorId?: string | null
): Promise<TrainingProgramRow | null> {
  try {
    const { data: existingByLegacy } = await client
      .from('training_programs')
      .select('*')
      .eq('legacy_course_id', course.id)
      .maybeSingle();

    let existing = existingByLegacy as TrainingProgramRow | null;
    if (!existing) {
      const { data: existingBySlug } = await client
        .from('training_programs')
        .select('*')
        .eq('slug', course.slug)
        .maybeSingle();
      existing = existingBySlug as TrainingProgramRow | null;
    }

    const basePayload = {
      slug: course.slug,
      title: course.title,
      program_category: 'course' as const,
      legacy_course_id: course.id,
      subtitle: course.category,
      short_description: course.short_description,
      detailed_description: course.detailed_description || course.overview,
      level: course.level,
      duration_label:
        course.duration_label ||
        (course.duration_weeks ? `${course.duration_weeks} Weeks` : null),
      delivery_mode: course.learning_mode,
      fee_inr: course.price_inr,
      cover_image_url: course.cover_image_url,
      eligibility: course.eligibility,
      prerequisites: course.prerequisites || [],
      learning_outcomes: course.learning_outcomes || [],
      technologies: course.technologies || course.hardware_tools || [],
      syllabus: course.syllabus || [],
      featured: Boolean(course.featured),
      display_order: course.display_order ?? 0,
      status: course.status,
      is_published: course.status === 'published' && Boolean(course.is_published),
      updated_by: actorId || null,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      const { data, error } = await client
        .from('training_programs')
        .update(basePayload)
        .eq('id', existing.id)
        .select('*')
        .single();
      if (!error && data) return data as TrainingProgramRow;
    } else {
      const { data, error } = await client
        .from('training_programs')
        .insert({
          ...basePayload,
          created_by: actorId || course.created_by || null,
        })
        .select('*')
        .single();
      if (!error && data) return data as TrainingProgramRow;
    }
  } catch (err) {
    console.warn('[training-sync] syncCourseToTrainingProgram note:', err);
  }
  return null;
}

export async function ensureTrainingProgramForCourse(
  client: DbClient,
  courseId: string,
  actorId?: string | null
): Promise<TrainingProgramRow | null> {
  const { data: existing } = await client
    .from('training_programs')
    .select('*')
    .eq('legacy_course_id', courseId)
    .maybeSingle();

  if (existing) return existing as TrainingProgramRow;

  const { data: course } = await client
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .maybeSingle();

  if (!course) return null;
  return syncCourseToTrainingProgram(client, course as CourseRow, actorId);
}

export async function deleteSyncedTrainingProgram(
  client: DbClient,
  courseId: string
): Promise<void> {
  try {
    await client.from('training_programs').delete().eq('legacy_course_id', courseId);
  } catch {
    // non-fatal cleanup
  }
}

export async function syncCourseBatchToTrainingBatch(
  client: DbClient,
  batch: CourseBatchRow,
  actorId?: string | null
): Promise<TrainingBatchRow | null> {
  if (!batch.course_id) return null;

  try {
    const trainingProgram = await ensureTrainingProgramForCourse(client, batch.course_id, actorId);
    if (!trainingProgram) return null;

    let existingTrainingBatch: TrainingBatchRow | null = null;
    if (batch.training_batch_id) {
      const { data } = await client
        .from('training_batches')
        .select('*')
        .eq('id', batch.training_batch_id)
        .maybeSingle();
      existingTrainingBatch = data as TrainingBatchRow | null;
    }

    if (!existingTrainingBatch) {
      // Check legacy_course_batch_id if present in schema, fallback cleanly
      const { data: byLegacy, error: legacyErr } = await client
        .from('training_batches')
        .select('*')
        .eq('legacy_course_batch_id', batch.id)
        .maybeSingle();
      if (!legacyErr && byLegacy) {
        existingTrainingBatch = byLegacy as TrainingBatchRow;
      }
    }

    if (!existingTrainingBatch && batch.batch_name) {
      const { data: byMatch } = await client
        .from('training_batches')
        .select('*')
        .eq('program_id', trainingProgram.id)
        .eq('batch_name', batch.batch_name)
        .maybeSingle();
      if (byMatch) existingTrainingBatch = byMatch as TrainingBatchRow;
    }

    const corePayload = {
      program_id: trainingProgram.id,
      instructor_id: batch.instructor_id ?? null,
      batch_name: batch.batch_name,
      batch_code: batch.batch_code,
      start_date: batch.start_date,
      end_date: batch.end_date,
      schedule_summary: batch.schedule,
      learning_mode: batch.learning_mode,
      capacity: batch.capacity,
      is_open: batch.is_open ?? true,
      status: batch.status || 'upcoming',
      updated_at: new Date().toISOString(),
    };

    const extendedPayload = {
      ...corePayload,
      legacy_course_batch_id: batch.id,
      enrollment_close_date: batch.enrollment_close_date,
    };

    let saved: TrainingBatchRow | null = null;
    if (existingTrainingBatch) {
      const first = await client
        .from('training_batches')
        .update(extendedPayload)
        .eq('id', existingTrainingBatch.id)
        .select('*')
        .single();
      if (!first.error && first.data) {
        saved = first.data as TrainingBatchRow;
      } else {
        const fallback = await client
          .from('training_batches')
          .update(corePayload)
          .eq('id', existingTrainingBatch.id)
          .select('*')
          .single();
        if (!fallback.error && fallback.data) saved = fallback.data as TrainingBatchRow;
      }
    } else {
      const first = await client
        .from('training_batches')
        .insert(extendedPayload)
        .select('*')
        .single();
      if (!first.error && first.data) {
        saved = first.data as TrainingBatchRow;
      } else {
        const fallback = await client
          .from('training_batches')
          .insert(corePayload)
          .select('*')
          .single();
        if (!fallback.error && fallback.data) saved = fallback.data as TrainingBatchRow;
      }
    }

    if (saved && batch.training_batch_id !== saved.id) {
      // Best-effort link back to course_batches if training_batch_id column exists
      await client
        .from('course_batches')
        .update({ training_batch_id: saved.id } as any)
        .eq('id', batch.id);
    }

    return saved;
  } catch (err) {
    console.warn('[training-sync] syncCourseBatchToTrainingBatch note:', err);
    return null;
  }
}

export async function resolveTrainingBatchForCourseBatch(
  client: DbClient,
  courseBatchId: string | null | undefined,
  actorId?: string | null
): Promise<TrainingBatchRow | null> {
  if (!courseBatchId) return null;

  const { data: cb } = await client
    .from('course_batches')
    .select('*')
    .eq('id', courseBatchId)
    .maybeSingle();

  if (!cb) return null;
  return syncCourseBatchToTrainingBatch(client, cb as CourseBatchRow, actorId);
}

export async function deleteSyncedTrainingBatch(
  client: DbClient,
  courseBatchId: string
): Promise<void> {
  try {
    const { data: cb } = await client
      .from('course_batches')
      .select('id, course_id, batch_name, training_batch_id')
      .eq('id', courseBatchId)
      .maybeSingle();

    const row = cb as (CourseBatchRow & { training_batch_id?: string | null }) | null;
    if (row?.training_batch_id) {
      await client.from('training_batches').delete().eq('id', row.training_batch_id);
      return;
    }

    // Fallback cleanup by legacy column or name + program
    await client
      .from('training_batches')
      .delete()
      .eq('legacy_course_batch_id', courseBatchId);
  } catch {
    // non-fatal cleanup
  }
}

export async function syncCourseEnrollmentToTrainingEnrollment(
  client: DbClient,
  params: {
    userId: string;
    userEmail: string;
    courseId: string;
    courseBatchId?: string | null;
    sourceEnquiryId?: string | null;
    status: EnrollmentStatus;
    approvedBy: string;
    approvedByEmail: string;
    notes?: string | null;
  }
): Promise<{
  trainingProgramId: string | null;
  trainingBatchId: string | null;
  trainingEnrollment: TrainingEnrollmentRow | null;
  error?: string;
}> {
  const program = await ensureTrainingProgramForCourse(client, params.courseId, params.approvedBy);
  if (!program) {
    return {
      trainingProgramId: null,
      trainingBatchId: null,
      trainingEnrollment: null,
      error: 'Course record could not be synced to training_programs.',
    };
  }

  let trainingBatchId: string | null = null;
  if (params.courseBatchId) {
    const tb = await resolveTrainingBatchForCourseBatch(client, params.courseBatchId, params.approvedBy);
    trainingBatchId = tb?.id || null;
  }

  const now = new Date().toISOString();
  const payload = {
    user_id: params.userId,
    user_email: params.userEmail,
    program_id: program.id,
    batch_id: trainingBatchId,
    source_enquiry_id: params.sourceEnquiryId || null,
    status: params.status,
    approved_by: params.approvedBy,
    approved_by_email: params.approvedByEmail,
    notes: params.notes || null,
    completed_at: params.status === 'completed' ? now : null,
    withdrawn_at: params.status === 'withdrawn' ? now : null,
    updated_at: now,
  };

  const { data, error } = await client
    .from('training_enrollments')
    .upsert(payload, { onConflict: 'user_id,program_id' })
    .select('*')
    .single();

  if (error) {
    return {
      trainingProgramId: program.id,
      trainingBatchId,
      trainingEnrollment: null,
      error: error.message,
    };
  }

  return {
    trainingProgramId: program.id,
    trainingBatchId,
    trainingEnrollment: data as TrainingEnrollmentRow,
  };
}

export async function syncInternshipEnrollmentRecord(
  client: DbClient,
  params: {
    userId: string;
    userEmail: string;
    programId: string;
    cycleId?: string | null;
    batchId?: string | null;
    applicationId?: string | null;
    status: EnrollmentStatus;
    approvedBy: string;
    approvedByEmail: string;
    notes?: string | null;
  }
): Promise<{
  internshipEnrollment: InternshipEnrollmentRow | null;
  error?: string;
}> {
  const now = new Date().toISOString();
  let effectiveCycleId = params.cycleId || null;

  if (!effectiveCycleId && params.batchId) {
    const { data: batchRow } = await client
      .from('internship_batches')
      .select('cycle_id')
      .eq('id', params.batchId)
      .maybeSingle();
    if (batchRow?.cycle_id) effectiveCycleId = batchRow.cycle_id;
  }
  if (!effectiveCycleId) {
    const { data: progRow } = await client
      .from('internship_programs')
      .select('cycle_id')
      .eq('id', params.programId)
      .maybeSingle();
    if (progRow?.cycle_id) effectiveCycleId = progRow.cycle_id;
  }

  const payload = {
    user_id: params.userId,
    user_email: params.userEmail,
    program_id: params.programId,
    cycle_id: effectiveCycleId,
    batch_id: params.batchId || null,
    application_id: params.applicationId || null,
    status: params.status,
    approved_by: params.approvedBy,
    approved_by_email: params.approvedByEmail,
    notes: params.notes || null,
    completed_at: params.status === 'completed' ? now : null,
    withdrawn_at: params.status === 'withdrawn' ? now : null,
    updated_at: now,
  };

  const { data, error } = await client
    .from('internship_enrollments')
    .upsert(payload, { onConflict: 'user_id,program_id' })
    .select('*')
    .single();

  if (error) {
    return {
      internshipEnrollment: null,
      error: error.message,
    };
  }

  // Refresh active seat count on batch if linked
  if (params.batchId) {
    const { count } = await client
      .from('internship_enrollments')
      .select('*', { count: 'exact', head: true })
      .eq('batch_id', params.batchId)
      .eq('status', 'active');
    if (typeof count === 'number') {
      await client.from('internship_batches').update({ seats_enrolled: count }).eq('id', params.batchId);
    }
  }

  return {
    internshipEnrollment: data as InternshipEnrollmentRow,
  };
}

export async function syncInstitutionalProgramToTrainingProgram(
  client: DbClient,
  instProg: InstitutionalProgramRow,
  actorId?: string | null
): Promise<TrainingProgramRow | null> {
  try {
    const { data: existingByLegacy } = await client
      .from('training_programs')
      .select('*')
      .eq('legacy_institutional_id', instProg.id)
      .maybeSingle();

    let existing = existingByLegacy as TrainingProgramRow | null;
    if (!existing) {
      const { data: existingBySlug } = await client
        .from('training_programs')
        .select('*')
        .eq('slug', instProg.slug)
        .maybeSingle();
      existing = existingBySlug as TrainingProgramRow | null;
    }

    const programCategory =
      instProg.audience === 'school' ? ('school_continuous' as const) : ('college_continuous' as const);

    const payload = {
      slug: instProg.slug,
      title: instProg.title,
      program_category: programCategory,
      legacy_institutional_id: instProg.id,
      subtitle: instProg.program_type,
      short_description: instProg.workshop_info || instProg.description,
      detailed_description: instProg.description,
      cover_image_url: instProg.image_url,
      learning_outcomes: instProg.highlights || [],
      technologies: instProg.technologies || [],
      featured: false,
      display_order: instProg.display_order ?? 0,
      status: instProg.status,
      is_published: instProg.status === 'published' && Boolean(instProg.is_published),
      updated_by: actorId || null,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      const { data, error } = await client
        .from('training_programs')
        .update(payload)
        .eq('id', existing.id)
        .select('*')
        .single();
      if (!error && data) return data as TrainingProgramRow;
    } else {
      const { data, error } = await client
        .from('training_programs')
        .insert({
          ...payload,
          created_by: actorId || instProg.created_by || null,
        })
        .select('*')
        .single();
      if (!error && data) return data as TrainingProgramRow;
    }
  } catch (err) {
    console.warn('[training-sync] syncInstitutionalProgramToTrainingProgram note:', err);
  }
  return null;
}

export async function ensureTrainingProgramForInstitutional(
  client: DbClient,
  institutionalProgramId: string,
  actorId?: string | null
): Promise<TrainingProgramRow | null> {
  const { data: existing } = await client
    .from('training_programs')
    .select('*')
    .eq('legacy_institutional_id', institutionalProgramId)
    .maybeSingle();

  if (existing) return existing as TrainingProgramRow;

  const { data: instProg } = await client
    .from('institutional_programs')
    .select('*')
    .eq('id', institutionalProgramId)
    .maybeSingle();

  if (!instProg) return null;
  return syncInstitutionalProgramToTrainingProgram(client, instProg as InstitutionalProgramRow, actorId);
}

export async function syncInstitutionalEnrollmentRecord(
  client: DbClient,
  params: {
    userId: string;
    userEmail: string;
    institutionalProgramId: string;
    institutionId?: string | null;
    institutionName?: string | null;
    batchId?: string | null;
    status: EnrollmentStatus;
    approvedBy: string;
    approvedByEmail: string;
    notes?: string | null;
  }
): Promise<{
  trainingProgramId: string | null;
  trainingEnrollment: TrainingEnrollmentRow | null;
  error?: string;
}> {
  const tp = await ensureTrainingProgramForInstitutional(
    client,
    params.institutionalProgramId,
    params.approvedBy
  );
  if (!tp) {
    return {
      trainingProgramId: null,
      trainingEnrollment: null,
      error: 'Institutional program could not be synced to training_programs.',
    };
  }

  const now = new Date().toISOString();
  const basePayload = {
    user_id: params.userId,
    user_email: params.userEmail,
    program_id: tp.id,
    batch_id: params.batchId || null,
    status: params.status,
    approved_by: params.approvedBy,
    approved_by_email: params.approvedByEmail,
    notes: params.notes || null,
    completed_at: params.status === 'completed' ? now : null,
    withdrawn_at: params.status === 'withdrawn' ? now : null,
    updated_at: now,
  };

  const extendedPayload = {
    ...basePayload,
    ...(params.institutionId ? { institution_id: params.institutionId } : {}),
    ...(params.institutionName ? { institution_name: params.institutionName } : {}),
  };

  let res = await client
    .from('training_enrollments')
    .upsert(extendedPayload, { onConflict: 'user_id,program_id' })
    .select('*')
    .single();

  if (res.error && (params.institutionId || params.institutionName)) {
    res = await client
      .from('training_enrollments')
      .upsert(basePayload, { onConflict: 'user_id,program_id' })
      .select('*')
      .single();
  }

  if (res.error) {
    return {
      trainingProgramId: tp.id,
      trainingEnrollment: null,
      error: res.error.message,
    };
  }

  return {
    trainingProgramId: tp.id,
    trainingEnrollment: res.data as TrainingEnrollmentRow,
  };
}


