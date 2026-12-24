import { NextResponse } from 'next/server';
import { verifyInstructorSession } from '@/lib/supabase/auth-guard';
import { createAdminServerClient } from '@/lib/supabase/server-auth';

export async function GET() {
  const session = await verifyInstructorSession();
  if (!session.authenticated || !session.user) {
    return NextResponse.json({ success: false, message: session.error || 'Forbidden' }, { status: 403 });
  }

  // Always use the authenticated SSR client so PostgreSQL RLS enforces instructor-level visibility
  const supabase = await createAdminServerClient();

  const [{ data: assignments, error }, { data: directBatches }] = await Promise.all([
    supabase
      .from('instructor_assignments')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    session.instructor?.id
      ? supabase
          .from('training_batches')
          .select('*, training_programs(id, title, slug, legacy_course_id)')
          .eq('instructor_id', session.instructor.id)
          .order('start_date', { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  const rows = assignments || [];
  const courseIdsFromAssignments = rows.map((r) => r.course_id).filter(Boolean) as string[];
  const courseIdsFromBatches = (directBatches || [])
    .map((b: any) => b.training_programs?.legacy_course_id)
    .filter(Boolean) as string[];
  const courseIds = Array.from(new Set([...courseIdsFromAssignments, ...courseIdsFromBatches]));

  const internshipIds = rows.map((r) => r.internship_program_id).filter(Boolean) as string[];
  const instIds = rows.map((r) => r.institutional_program_id).filter(Boolean) as string[];

  const [coursesRes, courseBatchesRes, internshipsRes, instProgramsRes, enrollmentsRes, tEnrollmentsRes] =
    await Promise.all([
      courseIds.length > 0
        ? supabase.from('courses').select('id, title, slug, learning_mode, status').in('id', courseIds)
        : Promise.resolve({ data: [] }),
      courseIds.length > 0
        ? supabase
            .from('course_batches')
            .select('id, course_id, batch_name, batch_code, start_date, end_date, schedule, learning_mode, is_open')
            .in('course_id', courseIds)
        : Promise.resolve({ data: [] }),
      internshipIds.length > 0
        ? supabase.from('internship_programs').select('id, title, slug, domain, duration, status').in('id', internshipIds)
        : Promise.resolve({ data: [] }),
      instIds.length > 0
        ? supabase.from('institutional_programs').select('id, title, slug, audience, program_type, status').in('id', instIds)
        : Promise.resolve({ data: [] }),
      supabase
        .from('enrollments')
        .select('id, user_email, program_type, course_id, course_batch_id, internship_program_id, institutional_program_id, status, enrolled_at'),
      supabase
        .from('training_enrollments')
        .select('id, user_email, program_id, batch_id, status, enrolled_at'),
    ]);

  return NextResponse.json({
    success: true,
    instructor: session.instructor,
    assignments: rows,
    assignedBatches: directBatches || [],
    courseBatches: courseBatchesRes.data || [],
    programs: {
      courses: coursesRes.data || [],
      internships: internshipsRes.data || [],
      institutional: instProgramsRes.data || [],
    },
    participants: enrollmentsRes.data || [],
    trainingParticipants: tEnrollmentsRes.data || [],
  });
}
