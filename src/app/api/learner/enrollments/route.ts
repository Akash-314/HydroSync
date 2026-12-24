import { NextResponse } from 'next/server';
import { verifyPublicUserSession } from '@/lib/supabase/auth-guard';
import { createAdminServerClient } from '@/lib/supabase/server-auth';

export async function GET() {
  const session = await verifyPublicUserSession();
  if (!session.authenticated || !session.user) {
    return NextResponse.json({ success: false, message: 'Authentication required.' }, { status: 401 });
  }

  // Strictly scoped via authenticated SSR session + explicit user_id filter (and RLS policy)
  const supabase = await createAdminServerClient();

  const [{ data: enrollments, error }, { data: trainingEnrollments }, { data: internshipEnrollments }, { data: history }] =
    await Promise.all([
      supabase
        .from('enrollments')
        .select('*')
        .eq('user_id', session.user.id)
        .order('enrolled_at', { ascending: false }),
      supabase
        .from('training_enrollments')
        .select('*')
        .eq('user_id', session.user.id)
        .order('enrolled_at', { ascending: false }),
      supabase
        .from('internship_enrollments')
        .select('*')
        .eq('user_id', session.user.id)
        .order('enrolled_at', { ascending: false }),
      supabase
        .from('enrollment_status_history')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  const rows = enrollments || [];
  const tRows = trainingEnrollments || [];
  const iRows = internshipEnrollments || [];

  const courseIds = rows.map((r) => r.course_id).filter(Boolean) as string[];
  const courseBatchIds = rows.map((r) => r.course_batch_id).filter(Boolean) as string[];
  const trainingProgramIds = tRows.map((r) => r.program_id).filter(Boolean) as string[];
  const trainingBatchIds = tRows.map((r) => r.batch_id).filter(Boolean) as string[];
  const internshipIds = Array.from(
    new Set([
      ...rows.map((r) => r.internship_program_id).filter(Boolean),
      ...iRows.map((r) => r.program_id).filter(Boolean),
    ])
  ) as string[];
  const internshipBatchIds = Array.from(
    new Set([
      ...rows.map((r) => r.internship_batch_id).filter(Boolean),
      ...iRows.map((r) => r.batch_id).filter(Boolean),
    ])
  ) as string[];
  const instIds = rows.map((r) => r.institutional_program_id).filter(Boolean) as string[];

  const [coursesRes, courseBatchesRes, tProgramsRes, tBatchesRes, internshipsRes, internshipBatchesRes, instRes] =
    await Promise.all([
      courseIds.length > 0
        ? supabase.from('courses').select('id, title, slug, category, learning_mode, duration_label').in('id', courseIds)
        : Promise.resolve({ data: [] }),
      courseBatchIds.length > 0
        ? supabase
            .from('course_batches')
            .select('id, batch_name, batch_code, start_date, end_date, schedule, learning_mode')
            .in('id', courseBatchIds)
        : Promise.resolve({ data: [] }),
      trainingProgramIds.length > 0
        ? supabase
            .from('training_programs')
            .select('id, title, slug, legacy_course_id, delivery_mode, duration_label')
            .in('id', trainingProgramIds)
        : Promise.resolve({ data: [] }),
      trainingBatchIds.length > 0
        ? supabase
            .from('training_batches')
            .select('id, batch_name, batch_code, start_date, end_date, schedule_summary, learning_mode')
            .in('id', trainingBatchIds)
        : Promise.resolve({ data: [] }),
      internshipIds.length > 0
        ? supabase.from('internship_programs').select('id, title, slug, domain, duration, mode').in('id', internshipIds)
        : Promise.resolve({ data: [] }),
      internshipBatchIds.length > 0
        ? supabase
            .from('internship_batches')
            .select('id, batch_name, batch_code, start_date, end_date, schedule, mode')
            .in('id', internshipBatchIds)
        : Promise.resolve({ data: [] }),
      instIds.length > 0
        ? supabase.from('institutional_programs').select('id, title, slug, audience, program_type').in('id', instIds)
        : Promise.resolve({ data: [] }),
    ]);

  const courseMap = new Map((coursesRes.data || []).map((c) => [c.id, c]));
  const courseBatchMap = new Map((courseBatchesRes.data || []).map((b) => [b.id, b]));
  const tProgMap = new Map((tProgramsRes.data || []).map((p) => [p.id, p]));
  const tBatchMap = new Map((tBatchesRes.data || []).map((b) => [b.id, b]));
  const internshipMap = new Map((internshipsRes.data || []).map((i) => [i.id, i]));
  const internshipBatchMap = new Map((internshipBatchesRes.data || []).map((b) => [b.id, b]));
  const instMap = new Map((instRes.data || []).map((p) => [p.id, p]));

  const coveredLegacyCourses = new Set<string>();
  const coveredInternships = new Set<string>();
  const enriched = rows.map((e) => {
    if (e.course_id) coveredLegacyCourses.add(e.course_id);
    if (e.internship_program_id) coveredInternships.add(e.internship_program_id);
    const cBatch = e.course_batch_id ? courseBatchMap.get(e.course_batch_id) || null : null;
    const iBatch = e.internship_batch_id ? internshipBatchMap.get(e.internship_batch_id) || null : null;
    const batch = cBatch || iBatch;
    return {
      ...e,
      program:
        e.program_type === 'course' && e.course_id
          ? courseMap.get(e.course_id) || null
          : e.program_type === 'internship' && e.internship_program_id
            ? internshipMap.get(e.internship_program_id) || null
            : e.program_type === 'institutional_program' && e.institutional_program_id
              ? instMap.get(e.institutional_program_id) || null
              : null,
      batch: batch
        ? {
            id: batch.id,
            batch_name: batch.batch_name,
            batch_code: batch.batch_code,
            start_date: batch.start_date,
            end_date: batch.end_date,
            schedule: batch.schedule,
            learning_mode: 'learning_mode' in batch ? batch.learning_mode : batch.mode,
          }
        : null,
    };
  });

  // Include any direct training_enrollments rows not already paired via legacy course_id
  for (const te of tRows) {
    const tp = tProgMap.get(te.program_id);
    if (tp?.legacy_course_id && coveredLegacyCourses.has(tp.legacy_course_id)) {
      continue;
    }
    const tb = te.batch_id ? tBatchMap.get(te.batch_id) : null;
    enriched.push({
      id: te.id,
      user_id: te.user_id,
      user_email: te.user_email,
      program_type: 'course',
      course_id: tp?.legacy_course_id || null,
      course_batch_id: null,
      internship_program_id: null,
      internship_batch_id: null,
      institutional_program_id: null,
      source_application_type: 'course_enquiry',
      source_application_id: te.source_enquiry_id,
      status: te.status,
      approved_by: te.approved_by,
      approved_by_email: te.approved_by_email,
      notes: te.notes,
      enrolled_at: te.enrolled_at,
      completed_at: te.completed_at,
      withdrawn_at: te.withdrawn_at,
      created_at: te.created_at,
      updated_at: te.updated_at,
      program: tp
        ? {
            id: tp.id,
            title: tp.title,
            slug: tp.slug,
            category: null,
            learning_mode: tp.delivery_mode,
            duration_label: tp.duration_label,
          }
        : null,
      batch: tb
        ? {
            id: tb.id,
            batch_name: tb.batch_name,
            batch_code: tb.batch_code,
            start_date: tb.start_date,
            end_date: tb.end_date,
            schedule: tb.schedule_summary,
            learning_mode: tb.learning_mode,
          }
        : null,
    });
  }

  // Include direct internship_enrollments rows not already paired
  for (const ie of iRows) {
    if (coveredInternships.has(ie.program_id)) continue;
    const ip = internshipMap.get(ie.program_id);
    const ib = ie.batch_id ? internshipBatchMap.get(ie.batch_id) : null;
    enriched.push({
      id: ie.id,
      user_id: ie.user_id,
      user_email: ie.user_email,
      program_type: 'internship',
      course_id: null,
      course_batch_id: null,
      internship_program_id: ie.program_id,
      internship_batch_id: ie.batch_id,
      institutional_program_id: null,
      source_application_type: 'internship_application',
      source_application_id: ie.application_id,
      status: ie.status,
      approved_by: ie.approved_by,
      approved_by_email: ie.approved_by_email,
      notes: ie.notes,
      enrolled_at: ie.enrolled_at,
      completed_at: ie.completed_at,
      withdrawn_at: ie.withdrawn_at,
      created_at: ie.created_at,
      updated_at: ie.updated_at,
      program: ip || null,
      batch: ib
        ? {
            id: ib.id,
            batch_name: ib.batch_name,
            batch_code: ib.batch_code,
            start_date: ib.start_date,
            end_date: ib.end_date,
            schedule: ib.schedule,
            learning_mode: ib.mode,
          }
        : null,
    });
  }

  return NextResponse.json({
    success: true,
    enrollments: enriched,
    trainingEnrollments: tRows,
    internshipEnrollments: iRows,
    history: history || [],
  });
}
