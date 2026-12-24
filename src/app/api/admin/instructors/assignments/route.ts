import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import {
  ensureTrainingProgramForCourse,
  resolveTrainingBatchForCourseBatch,
} from '@/lib/supabase/services/training-sync';
import type { EnrollmentProgramType } from '@/lib/supabase/types';

export async function GET() {
  const auth = await verifyAdminSession(['owner', 'manager', 'course_manager', 'internship_manager']);
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();

  try {
    const [
      instructorsRes,
      assignmentsRes,
      coursesRes,
      courseBatchesRes,
      internshipsRes,
      institutionalRes,
    ] = await Promise.all([
      client.from('instructors').select('*').order('full_name', { ascending: true }),
      client.from('instructor_assignments').select('*').order('created_at', { ascending: false }),
      client.from('courses').select('id, title, slug, status').order('title', { ascending: true }),
      client
        .from('course_batches')
        .select('id, course_id, batch_name, start_date, schedule, is_open')
        .order('start_date', { ascending: true }),
      client.from('internship_programs').select('id, title, slug, status').order('title', { ascending: true }),
      client.from('institutional_programs').select('id, title, slug, audience, status').order('title', { ascending: true }),
    ]);

    return NextResponse.json({
      success: true,
      instructors: instructorsRes.data || [],
      assignments: assignmentsRes.data || [],
      courseBatches: courseBatchesRes.data || [],
      programs: {
        courses: coursesRes.data || [],
        internships: internshipsRes.data || [],
        institutional: institutionalRes.data || [],
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'manager', 'course_manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const instructorId = String(body?.instructor_id || '').trim();
    const programType = body?.program_type as EnrollmentProgramType;
    const programId = String(body?.program_id || '').trim();
    const courseBatchId =
      programType === 'course' && typeof body?.course_batch_id === 'string' && body.course_batch_id.trim()
        ? body.course_batch_id.trim()
        : null;
    const notes = typeof body?.notes === 'string' ? body.notes.trim() || null : null;

    if (!instructorId || !programId || !['course', 'internship', 'institutional_program'].includes(programType)) {
      return NextResponse.json(
        { success: false, message: 'Instructor ID, valid program type, and program ID are required.' },
        { status: 400 }
      );
    }

    const { data: instructor } = await client
      .from('instructors')
      .select('id, is_active, email, full_name')
      .eq('id', instructorId)
      .maybeSingle();

    if (!instructor || !instructor.is_active) {
      return NextResponse.json(
        { success: false, message: 'Active invited instructor record not found.' },
        { status: 404 }
      );
    }

    let trainingProgramId: string | null = null;
    let trainingBatchId: string | null = null;

    if (programType === 'course') {
      const tp = await ensureTrainingProgramForCourse(client, programId, auth.adminUser.id);
      trainingProgramId = tp?.id || null;

      if (courseBatchId) {
        const tb = await resolveTrainingBatchForCourseBatch(client, courseBatchId, auth.adminUser.id);
        trainingBatchId = tb?.id || null;

        if (tb) {
          await client
            .from('training_batches')
            .update({ instructor_id: instructorId, updated_at: new Date().toISOString() })
            .eq('id', tb.id);
        }
        // Best-effort mirror on course_batches
        await client
          .from('course_batches')
          .update({ instructor_id: instructorId } as any)
          .eq('id', courseBatchId);
      }
    }

    const basePayload = {
      instructor_id: instructorId,
      program_type: programType,
      course_id: programType === 'course' ? programId : null,
      internship_program_id: programType === 'internship' ? programId : null,
      institutional_program_id: programType === 'institutional_program' ? programId : null,
      assigned_by: auth.adminUser.id,
      assigned_by_email: auth.adminUser.email,
      notes,
      is_active: true,
    };

    const extendedPayload = {
      ...basePayload,
      course_batch_id: courseBatchId,
      training_program_id: trainingProgramId,
      training_batch_id: trainingBatchId,
    };

    let result = await client.from('instructor_assignments').insert(extendedPayload).select().single();
    if (result.error && (courseBatchId || trainingProgramId)) {
      result = await client.from('instructor_assignments').insert(basePayload).select().single();
    }

    if (result.error) {
      return NextResponse.json({ success: false, message: result.error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'assign_instructor',
      entityType: 'instructor_assignment',
      entityId: result.data.id,
      details: {
        instructor_email: instructor.email,
        program_type: programType,
        program_id: programId,
        course_batch_id: courseBatchId,
      },
    });

    return NextResponse.json({ success: true, assignment: result.data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'manager', 'course_manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const id = new URL(req.url).searchParams.get('id');
  if (!id) {
    return NextResponse.json({ success: false, message: 'Assignment ID required.' }, { status: 400 });
  }

  const client = await getAdminDbClient();

  // Check if removing a batch assignment so we can also clear batch instructor_id
  const { data: existing } = await client
    .from('instructor_assignments')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  const row = existing as (Record<string, any> | null);
  if (row?.course_batch_id) {
    await client.from('course_batches').update({ instructor_id: null } as any).eq('id', row.course_batch_id);
  }
  if (row?.training_batch_id) {
    await client.from('training_batches').update({ instructor_id: null }).eq('id', row.training_batch_id);
  }

  const { error } = await client.from('instructor_assignments').delete().eq('id', id);
  if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });

  await logAdminActivity({
    adminId: auth.adminUser.id,
    adminEmail: auth.adminUser.email,
    action: 'remove_instructor_assignment',
    entityType: 'instructor_assignment',
    entityId: id,
  });

  return NextResponse.json({ success: true });
}
