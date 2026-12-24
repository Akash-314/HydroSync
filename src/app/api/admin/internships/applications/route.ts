import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { getAttachmentSignedUrl } from '@/lib/supabase/storage';
import { normalizeEmail } from '@/lib/supabase/admin-allowlist';
import { syncInternshipEnrollmentRecord } from '@/lib/supabase/services/training-sync';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const program = searchParams.get('program');
  const search = searchParams.get('search');
  const resumePath = searchParams.get('resumePath');
  const historyFor = searchParams.get('historyFor');

  // If requesting a signed download URL for a private resume in application-attachments
  if (resumePath) {
    const { url, error } = await getAttachmentSignedUrl(resumePath, 3600, client);
    if (error || !url) {
      return NextResponse.json({ success: false, message: error || 'Failed to sign URL' }, { status: 400 });
    }
    return NextResponse.json({ success: true, signedUrl: url });
  }

  // If requesting status history + current enrollment for a specific application
  if (historyFor) {
    const { data: appRow } = await client
      .from('internship_applications')
      .select('id, application_id, email, program_id')
      .or(`id.eq.${historyFor},application_id.eq.${historyFor}`)
      .maybeSingle();

    const [{ data: history }, { data: enrollments }] = await Promise.all([
      client
        .from('application_status_history')
        .select('*')
        .eq('application_type', 'internship')
        .eq('application_id', appRow?.application_id || historyFor)
        .order('created_at', { ascending: false }),
      appRow?.id
        ? client
            .from('internship_enrollments')
            .select('*')
            .eq('application_id', appRow.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    return NextResponse.json({
      success: true,
      history: history || [],
      enrollment: enrollments || null,
    });
  }

  try {
    let query = client
      .from('internship_applications')
      .select('*')
      .order('created_at', { ascending: false });

    if (status && status !== 'all') {
      query = query.eq('status', status as any);
    }
    if (program && program !== 'all') {
      query = query.eq('preferred_program', program);
    }
    if (search) {
      query = query.or(
        `full_name.ilike.%${search}%,email.ilike.%${search}%,college.ilike.%${search}%,application_id.ilike.%${search}%`
      );
    }

    const [appsRes, cyclesRes, programsRes, batchesRes, activeEnrollmentsRes] = await Promise.all([
      query,
      client
        .from('internship_cycles')
        .select('id, name, season, cycle_year, status')
        .order('cycle_year', { ascending: false }),
      client
        .from('internship_programs')
        .select('id, title, slug, cycle_id, status')
        .order('title', { ascending: true }),
      client
        .from('internship_batches')
        .select('id, program_id, cycle_id, batch_name, start_date, capacity, seats_enrolled, is_active')
        .order('start_date', { ascending: true }),
      client
        .from('internship_enrollments')
        .select('id, user_email, program_id, cycle_id, batch_id, application_id, status, enrolled_at'),
    ]);

    if (appsRes.error) {
      return NextResponse.json({ success: false, message: appsRes.error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      applications: appsRes.data || [],
      cycles: cyclesRes.data || [],
      programs: programsRes.data || [],
      batches: batchesRes.data || [],
      enrollments: activeEnrollmentsRes.data || [],
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const {
      id,
      newStatus,
      notes,
      cycle_id: rawCycleId,
      program_id: rawProgramId,
      batch_id: rawBatchId,
      activateEnrollment = true,
    } = body;

    if (!id || !newStatus) {
      return NextResponse.json(
        { success: false, message: 'Application ID and new status are required' },
        { status: 400 }
      );
    }

    const cycleId = typeof rawCycleId === 'string' && rawCycleId.trim() ? rawCycleId.trim() : null;
    const programId = typeof rawProgramId === 'string' && rawProgramId.trim() ? rawProgramId.trim() : null;
    const batchId = typeof rawBatchId === 'string' && rawBatchId.trim() ? rawBatchId.trim() : null;

    // 1. Fetch current application record
    const { data: currentApp, error: fetchError } = await client
      .from('internship_applications')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !currentApp) {
      return NextResponse.json({ success: false, message: 'Application not found' }, { status: 404 });
    }

    const oldStatus = currentApp.status;
    const effectiveProgramId = programId ?? currentApp.program_id ?? null;
    const effectiveBatchId = batchId ?? currentApp.batch_id ?? null;
    let effectiveCycleId = cycleId ?? currentApp.cycle_id ?? null;

    if (!effectiveCycleId && effectiveBatchId) {
      const { data: bRow } = await client
        .from('internship_batches')
        .select('cycle_id')
        .eq('id', effectiveBatchId)
        .maybeSingle();
      if (bRow?.cycle_id) effectiveCycleId = bRow.cycle_id;
    }
    if (!effectiveCycleId && effectiveProgramId) {
      const { data: pRow } = await client
        .from('internship_programs')
        .select('cycle_id')
        .eq('id', effectiveProgramId)
        .maybeSingle();
      if (pRow?.cycle_id) effectiveCycleId = pRow.cycle_id;
    }

    // Enforce capacity check before accepting into a limited batch
    if (newStatus === 'accepted' && effectiveBatchId) {
      const { data: targetBatch } = await client
        .from('internship_batches')
        .select('id, program_id, batch_name, capacity, seats_enrolled, is_active')
        .eq('id', effectiveBatchId)
        .maybeSingle();

      if (!targetBatch) {
        return NextResponse.json({ success: false, message: 'Selected internship batch not found.' }, { status: 400 });
      }
      if (effectiveProgramId && targetBatch.program_id !== effectiveProgramId) {
        return NextResponse.json(
          { success: false, message: 'Selected batch does not belong to the chosen internship program.' },
          { status: 400 }
        );
      }
      if (
        targetBatch.capacity !== null &&
        targetBatch.capacity > 0 &&
        (targetBatch.seats_enrolled || 0) >= targetBatch.capacity
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Batch "${targetBatch.batch_name || 'Selected Batch'}" has reached capacity (${targetBatch.capacity} seats).`,
          },
          { status: 400 }
        );
      }
    }

    // 2. Update status + cycle/program/batch assignment in internship_applications
    const existingMeta =
      typeof currentApp.metadata === 'object' && currentApp.metadata !== null
        ? (currentApp.metadata as Record<string, any>)
        : {};

    const { data: updatedApp, error: updateError } = await client
      .from('internship_applications')
      .update({
        status: newStatus,
        cycle_id: effectiveCycleId,
        program_id: effectiveProgramId,
        batch_id: effectiveBatchId,
        metadata: {
          ...existingMeta,
          last_reviewed_by: auth.adminUser.email,
          last_reviewed_at: new Date().toISOString(),
          internal_notes: notes || null,
        },
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ success: false, message: updateError.message }, { status: 400 });
    }

    // 3. Log to application_status_history
    await client.from('application_status_history').insert({
      application_id: currentApp.application_id,
      application_type: 'internship',
      old_status: oldStatus,
      new_status: newStatus,
      changed_by: auth.adminUser.id,
      changed_by_email: auth.adminUser.email,
      notes: notes || null,
    });

    // 4. Create active internship enrollment ONLY upon confirmed acceptance
    let enrollmentCreated = false;
    let enrollmentNote: string | null = null;
    let internshipEnrollment = null;

    if (newStatus === 'accepted' && activateEnrollment) {
      if (!effectiveProgramId) {
        enrollmentNote =
          'Application marked Accepted, but no target Internship Program was selected yet. Assign a program and click Accept & Enroll to create the enrollment.';
      } else {
        const cleanEmail = normalizeEmail(currentApp.email);
        const { data: userProfile } = await client
          .from('user_profiles')
          .select('id, email, email_confirmed')
          .eq('email', cleanEmail)
          .maybeSingle();

        const targetUserId = currentApp.user_id || userProfile?.id || null;

        if (!targetUserId || !userProfile) {
          enrollmentNote = `Application marked Accepted & assigned. Active enrollment cannot be activated until ${cleanEmail} registers a HydroSync account.`;
        } else {
          const syncRes = await syncInternshipEnrollmentRecord(client, {
            userId: targetUserId,
            userEmail: userProfile.email,
            programId: effectiveProgramId,
            cycleId: effectiveCycleId,
            batchId: effectiveBatchId,
            applicationId: currentApp.id,
            status: 'active',
            approvedBy: auth.adminUser.id,
            approvedByEmail: auth.adminUser.email,
            notes: notes || `Accepted from application ${currentApp.application_id}`,
          });

          if (syncRes.error) {
            enrollmentNote = `Application accepted, but internship_enrollments sync warned: ${syncRes.error}`;
          } else {
            internshipEnrollment = syncRes.internshipEnrollment;
            enrollmentCreated = true;

            // Mirror cleanly to unified enrollments for Account/Learner Portal & history log
            await client.from('enrollments').insert({
              user_id: targetUserId,
              user_email: userProfile.email,
              program_type: 'internship',
              internship_program_id: effectiveProgramId,
              internship_batch_id: effectiveBatchId,
              source_application_type: 'internship_application',
              source_application_id: currentApp.id,
              status: 'active',
              approved_by: auth.adminUser.id,
              approved_by_email: auth.adminUser.email,
              notes: notes || `Accepted from application ${currentApp.application_id}`,
            });
          }
        }
      }
    }

    // 5. Log to admin activity
    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'status_change',
      entityType: 'internship_application',
      entityId: currentApp.application_id,
      details: {
        applicant: currentApp.full_name,
        oldStatus,
        newStatus,
        cycle_id: effectiveCycleId,
        program_id: effectiveProgramId,
        batch_id: effectiveBatchId,
        enrollment_created: enrollmentCreated,
        notes,
      },
    });

    revalidatePath('/portal');
    revalidatePath('/portal/programs');
    revalidatePath('/portal/recorded-lectures');

    return NextResponse.json({
      success: true,
      application: updatedApp,
      enrollmentCreated,
      internshipEnrollment,
      message:
        enrollmentNote ||
        (enrollmentCreated
          ? `Applicant accepted, assigned, and active internship enrollment created.`
          : `Applicant status updated from ${oldStatus} to ${newStatus}.`),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
