import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { normalizeEmail } from '@/lib/supabase/admin-allowlist';
import {
  syncCourseEnrollmentToTrainingEnrollment,
  syncInternshipEnrollmentRecord,
} from '@/lib/supabase/services/training-sync';
import type { EnrollmentProgramType, EnrollmentStatus } from '@/lib/supabase/types';

const VALID_STATUSES: EnrollmentStatus[] = ['active', 'inactive', 'completed', 'withdrawn'];

export async function GET(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'manager', 'course_manager', 'internship_manager']);
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const programType = searchParams.get('programType');
  const search = searchParams.get('search');

  try {
    let query = client.from('enrollments').select('*').order('created_at', { ascending: false });
    if (status && status !== 'all') {
      query = query.eq('status', status as EnrollmentStatus);
    }
    if (programType && programType !== 'all') {
      query = query.eq('program_type', programType as EnrollmentProgramType);
    }
    if (search) {
      query = query.ilike('user_email', `%${search}%`);
    }

    const [
      enrollmentsRes,
      trainingEnrollmentsRes,
      profilesRes,
      coursesRes,
      courseBatchesRes,
      internshipsRes,
      internshipBatchesRes,
      institutionalRes,
      internshipAppsRes,
      courseEnquiriesRes,
    ] = await Promise.all([
      query,
      client.from('training_enrollments').select('*').order('created_at', { ascending: false }),
      client
        .from('user_profiles')
        .select('id, email, full_name, role, email_confirmed')
        .order('email', { ascending: true }),
      client.from('courses').select('id, title, slug, status').order('title', { ascending: true }),
      client
        .from('course_batches')
        .select('id, course_id, batch_name, batch_code, start_date, end_date, schedule, learning_mode, capacity, seats_booked, is_open')
        .order('start_date', { ascending: true }),
      client.from('internship_programs').select('id, title, slug, status').order('title', { ascending: true }),
      client
        .from('internship_batches')
        .select('id, program_id, batch_name, start_date, is_active')
        .order('start_date', { ascending: true }),
      client.from('institutional_programs').select('id, title, slug, audience').order('title', { ascending: true }),
      client
        .from('internship_applications')
        .select('id, application_id, full_name, email, preferred_program, status, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      client
        .from('course_enquiries')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    if (enrollmentsRes.error) {
      return NextResponse.json({ success: false, message: enrollmentsRes.error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      enrollments: enrollmentsRes.data || [],
      trainingEnrollments: trainingEnrollmentsRes.data || [],
      learners: profilesRes.data || [],
      programs: {
        courses: coursesRes.data || [],
        internships: internshipsRes.data || [],
        institutional: institutionalRes.data || [],
      },
      batches: {
        courses: courseBatchesRes.data || [],
        internships: internshipBatchesRes.data || [],
      },
      pendingApplications: {
        internships: internshipAppsRes.data || [],
        courses: courseEnquiriesRes.data || [],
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
    const cleanEmail = normalizeEmail(body?.user_email);
    const programType = body?.program_type as EnrollmentProgramType;
    const programId = String(body?.program_id || '').trim();
    const requestedStatus = (body?.status || 'active') as EnrollmentStatus;
    const batchId = typeof body?.batch_id === 'string' && body.batch_id.trim() ? body.batch_id.trim() : null;
    const notes = typeof body?.notes === 'string' ? body.notes.trim() || null : null;
    const sourceAppType = body?.source_application_type || 'direct_admin';
    const sourceAppId =
      typeof body?.source_application_id === 'string' && body.source_application_id.trim()
        ? body.source_application_id.trim()
        : null;

    if (!cleanEmail || !programId || !['course', 'internship', 'institutional_program'].includes(programType)) {
      return NextResponse.json(
        { success: false, message: 'Verified user email, valid program type, and program selection are required.' },
        { status: 400 }
      );
    }

    if (!VALID_STATUSES.includes(requestedStatus)) {
      return NextResponse.json({ success: false, message: 'Invalid enrollment status.' }, { status: 400 });
    }

    // Associate enrollment with a registered participant account
    const { data: userProfile, error: profErr } = await client
      .from('user_profiles')
      .select('id, email, full_name, email_confirmed')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (profErr || !userProfile) {
      return NextResponse.json(
        {
          success: false,
          message: `No registered account found for ${cleanEmail}. The participant must register an account before enrollment can be activated.`,
        },
        { status: 400 }
      );
    }

    // Validate selected course batch capacity / enrollment availability if supplied
    if (programType === 'course' && batchId) {
      const { data: batchRow } = await client
        .from('course_batches')
        .select('id, course_id, batch_name, capacity, seats_booked, is_open')
        .eq('id', batchId)
        .maybeSingle();

      if (!batchRow || batchRow.course_id !== programId) {
        return NextResponse.json(
          { success: false, message: 'Selected batch does not belong to the chosen course.' },
          { status: 400 }
        );
      }

      if (!batchRow.is_open && requestedStatus === 'active') {
        return NextResponse.json(
          {
            success: false,
            message: `Enrollment is currently disabled on batch "${batchRow.batch_name || 'Selected Batch'}". Re-open batch enrollment in Course Management first.`,
          },
          { status: 400 }
        );
      }

      if (
        batchRow.capacity !== null &&
        batchRow.capacity > 0 &&
        requestedStatus === 'active' &&
        (batchRow.seats_booked || 0) >= batchRow.capacity
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Batch "${batchRow.batch_name || 'Selected Batch'}" has reached its maximum capacity (${batchRow.capacity} seats).`,
          },
          { status: 400 }
        );
      }
    }

    const payload = {
      user_id: userProfile.id,
      user_email: userProfile.email,
      program_type: programType,
      course_id: programType === 'course' ? programId : null,
      course_batch_id: programType === 'course' ? batchId : null,
      internship_program_id: programType === 'internship' ? programId : null,
      internship_batch_id: programType === 'internship' ? batchId : null,
      institutional_program_id: programType === 'institutional_program' ? programId : null,
      source_application_type: sourceAppType,
      source_application_id: sourceAppId,
      status: requestedStatus,
      approved_by: auth.adminUser.id,
      approved_by_email: auth.adminUser.email,
      notes,
    };

    const { data, error } = await client
      .from('enrollments')
      .insert(payload)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    // Create normalized training_enrollments record linked to participant, course & batch
    let trainingEnrollment = null;
    if (programType === 'course') {
      const syncResult = await syncCourseEnrollmentToTrainingEnrollment(client, {
        userId: userProfile.id,
        userEmail: userProfile.email,
        courseId: programId,
        courseBatchId: batchId,
        sourceEnquiryId: sourceAppType === 'course_enquiry' ? sourceAppId : null,
        status: requestedStatus,
        approvedBy: auth.adminUser.id,
        approvedByEmail: auth.adminUser.email,
        notes,
      });

      if (syncResult.error) {
        console.warn('[enrollments] training_enrollments sync warning:', syncResult.error);
      } else {
        trainingEnrollment = syncResult.trainingEnrollment;
      }

      // Increment booked count when activating a batch enrollment
      if (batchId && requestedStatus === 'active') {
        const { count } = await client
          .from('enrollments')
          .select('*', { count: 'exact', head: true })
          .eq('course_batch_id', batchId)
          .eq('status', 'active');
        if (typeof count === 'number') {
          await client.from('course_batches').update({ seats_booked: count }).eq('id', batchId);
          if (syncResult.trainingBatchId) {
            await client
              .from('training_batches')
              .update({ seats_filled: count })
              .eq('id', syncResult.trainingBatchId);
          }
        }
      }

      // Update source enquiry to enrolled upon admin approval
      if (sourceAppType === 'course_enquiry' && sourceAppId) {
        await client
          .from('course_enquiries')
          .update({ status: 'enrolled' })
          .eq('id', sourceAppId);
      }
    }

    let internshipEnrollment = null;
    if (programType === 'internship') {
      const intSyncRes = await syncInternshipEnrollmentRecord(client, {
        userId: userProfile.id,
        userEmail: userProfile.email,
        programId,
        batchId,
        applicationId: sourceAppType === 'internship_application' ? sourceAppId : null,
        status: requestedStatus,
        approvedBy: auth.adminUser.id,
        approvedByEmail: auth.adminUser.email,
        notes,
      });
      if (!intSyncRes.error) {
        internshipEnrollment = intSyncRes.internshipEnrollment;
      }
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'create_enrollment',
      entityType:
        programType === 'course'
          ? 'training_enrollment'
          : programType === 'internship'
            ? 'internship_enrollment'
            : 'enrollment',
      entityId: trainingEnrollment?.id || internshipEnrollment?.id || data.id,
      details: {
        learner_email: userProfile.email,
        program_type: programType,
        program_id: programId,
        batch_id: batchId,
        training_enrollment_id: trainingEnrollment?.id || null,
        internship_enrollment_id: internshipEnrollment?.id || null,
        status: requestedStatus,
      },
    });

    revalidatePath('/portal');
    revalidatePath('/portal/programs');
    revalidatePath('/portal/live-classes');
    revalidatePath('/portal/recorded-lectures');

    return NextResponse.json({
      success: true,
      enrollment: data,
      trainingEnrollment,
      internshipEnrollment,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
