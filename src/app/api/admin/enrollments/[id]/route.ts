import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import {
  syncCourseEnrollmentToTrainingEnrollment,
  syncInternshipEnrollmentRecord,
} from '@/lib/supabase/services/training-sync';
import type { EnrollmentRow, EnrollmentStatus } from '@/lib/supabase/types';

const VALID_STATUSES: EnrollmentStatus[] = ['active', 'inactive', 'completed', 'withdrawn'];

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'manager', 'course_manager', 'internship_manager']);
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  const [{ data: enrollment, error }, { data: history }] = await Promise.all([
    client.from('enrollments').select('*').eq('id', id).maybeSingle(),
    client
      .from('enrollment_status_history')
      .select('*')
      .eq('enrollment_id', id)
      .order('created_at', { ascending: false }),
  ]);

  if (error || !enrollment) {
    return NextResponse.json({ success: false, message: 'Enrollment not found.' }, { status: 404 });
  }

  return NextResponse.json({ success: true, enrollment, history: history || [] });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'manager', 'course_manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const newStatus = body?.status as EnrollmentStatus;
    const notes = typeof body?.notes === 'string' ? body.notes.trim() || null : null;

    if (!VALID_STATUSES.includes(newStatus)) {
      return NextResponse.json({ success: false, message: 'Invalid enrollment status.' }, { status: 400 });
    }

    const updates: Partial<EnrollmentRow> = {
      status: newStatus,
      notes,
      approved_by: auth.adminUser.id,
      approved_by_email: auth.adminUser.email,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await client
      .from('enrollments')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    const enr = data as EnrollmentRow;
    if (enr.program_type === 'course' && enr.course_id) {
      const syncRes = await syncCourseEnrollmentToTrainingEnrollment(client, {
        userId: enr.user_id,
        userEmail: enr.user_email,
        courseId: enr.course_id,
        courseBatchId: enr.course_batch_id,
        status: newStatus,
        approvedBy: auth.adminUser.id,
        approvedByEmail: auth.adminUser.email,
        notes,
      });

      if (enr.course_batch_id) {
        const { count } = await client
          .from('enrollments')
          .select('*', { count: 'exact', head: true })
          .eq('course_batch_id', enr.course_batch_id)
          .eq('status', 'active');
        if (typeof count === 'number') {
          await client.from('course_batches').update({ seats_booked: count }).eq('id', enr.course_batch_id);
          if (syncRes.trainingBatchId) {
            await client
              .from('training_batches')
              .update({ seats_filled: count })
              .eq('id', syncRes.trainingBatchId);
          }
        }
      }
    } else if (enr.program_type === 'internship' && enr.internship_program_id) {
      await syncInternshipEnrollmentRecord(client, {
        userId: enr.user_id,
        userEmail: enr.user_email,
        programId: enr.internship_program_id,
        batchId: enr.internship_batch_id,
        status: newStatus,
        approvedBy: auth.adminUser.id,
        approvedByEmail: auth.adminUser.email,
        notes,
      });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update_enrollment_status',
      entityType: 'enrollment',
      entityId: id,
      details: { status: newStatus, notes },
    });

    revalidatePath('/portal');
    revalidatePath('/portal/programs');
    revalidatePath('/portal/live-classes');
    revalidatePath('/portal/recorded-lectures');

    return NextResponse.json({ success: true, enrollment: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
