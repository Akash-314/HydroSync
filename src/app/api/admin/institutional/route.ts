import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { toSlug, optStr, optArr, optNum, normalizeStatus } from '@/lib/cms/validators';
import { normalizeEmail } from '@/lib/supabase/admin-allowlist';
import {
  syncInstitutionalProgramToTrainingProgram,
  syncInstitutionalEnrollmentRecord,
} from '@/lib/supabase/services/training-sync';
import type { EnrollmentStatus, InstitutionalProgramRow } from '@/lib/supabase/types';

const VALID_STATUSES: EnrollmentStatus[] = ['active', 'inactive', 'completed', 'withdrawn'];

export async function GET(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();
  const { searchParams } = new URL(req.url);
  const audience = searchParams.get('audience'); // 'school' | 'college' | null

  try {
    let progQuery = client
      .from('institutional_programs')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (audience === 'school' || audience === 'college') {
      progQuery = progQuery.in('audience', [audience, 'both']);
    }

    const [
      programsRes,
      institutionsRes,
      enquiriesRes,
      instructorsRes,
      assignmentsRes,
      enrollmentsRes,
      learnersRes,
      specialEventsRes,
    ] = await Promise.all([
      progQuery,
      client
        .from('institutions')
        .select('*')
        .order('name', { ascending: true })
        .then((r) => (r.error ? { data: [] } : r)),
      client
        .from('institutional_enquiries')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
      client.from('instructors').select('*').eq('is_active', true).order('full_name', { ascending: true }),
      client
        .from('instructor_assignments')
        .select('*')
        .eq('program_type', 'institutional_program')
        .eq('is_active', true)
        .order('created_at', { ascending: false }),
      client
        .from('enrollments')
        .select('*')
        .eq('program_type', 'institutional_program')
        .order('created_at', { ascending: false }),
      client
        .from('user_profiles')
        .select('id, email, full_name, email_confirmed')
        .order('email', { ascending: true }),
      client
        .from('live_sessions')
        .select('*')
        .eq('session_kind', 'special_live_event')
        .order('starts_at', { ascending: false })
        .limit(100),
    ]);

    return NextResponse.json({
      success: true,
      programs: programsRes.data || [],
      institutions: institutionsRes.data || [],
      enquiries: enquiriesRes.data || [],
      instructors: instructorsRes.data || [],
      assignments: assignmentsRes.data || [],
      enrollments: enrollmentsRes.data || [],
      learners: learnersRes.data || [],
      specialEvents: specialEventsRes.data || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const entity = body?.entity || 'program';

    // 1. Create / Update Continuous School or College Program
    if (entity === 'program') {
      const title = optStr(body.title);
      if (!title || title.length < 2) {
        return NextResponse.json({ success: false, message: 'Program title is required (min 2 chars).' }, { status: 400 });
      }

      const audience = (body.audience === 'school' || body.audience === 'college' || body.audience === 'both')
        ? body.audience
        : 'college';
      const status = normalizeStatus(body.status, true);
      const isPublished = status === 'published';
      const slug = (optStr(body.slug) || `${audience}-${toSlug(title)}-${Date.now().toString(36)}`).toLowerCase();

      const baseRecord = {
        audience,
        title,
        slug,
        program_type: optStr(body.program_type),
        description: optStr(body.description),
        highlights: optArr(body.highlights),
        image_url: optStr(body.image_url),
        cta_text: optStr(body.cta_text),
        cta_url: optStr(body.cta_url),
        display_order: optNum(body.display_order) ?? 0,
        status,
        is_published: isPublished,
        updated_by: auth.adminUser.id,
        updated_at: new Date().toISOString(),
      };

      const extendedRecord = {
        ...baseRecord,
        technologies: optArr(body.technologies),
        learning_areas: optArr(body.learning_areas),
        workshop_info: optStr(body.workshop_info),
        is_continuous: true,
      };

      let result;
      if (body.id) {
        result = await client
          .from('institutional_programs')
          .update(extendedRecord)
          .eq('id', body.id)
          .select()
          .single();
        if (result.error) {
          result = await client
            .from('institutional_programs')
            .update(baseRecord)
            .eq('id', body.id)
            .select()
            .single();
        }
      } else {
        result = await client
          .from('institutional_programs')
          .insert({ ...extendedRecord, created_by: auth.adminUser.id })
          .select()
          .single();
        if (result.error) {
          result = await client
            .from('institutional_programs')
            .insert({ ...baseRecord, created_by: auth.adminUser.id })
            .select()
            .single();
        }
      }

      if (result.error || !result.data) {
        return NextResponse.json(
          { success: false, message: result.error?.message || 'Could not save program.' },
          { status: 400 }
        );
      }

      const savedProg = result.data as InstitutionalProgramRow;
      await syncInstitutionalProgramToTrainingProgram(client, savedProg, auth.adminUser.id);

      await logAdminActivity({
        adminId: auth.adminUser.id,
        adminEmail: auth.adminUser.email,
        action: body.id ? 'update' : 'create',
        entityType: 'institutional_program',
        entityId: savedProg.id,
        details: { title: savedProg.title, audience: savedProg.audience, status: savedProg.status },
      });

      revalidatePath('/for-schools');
      revalidatePath('/for-colleges');
      return NextResponse.json({ success: true, program: savedProg });
    }

    // 2. Register or Update Institution
    if (entity === 'institution') {
      const name = optStr(body.name);
      if (!name || name.length < 2) {
        return NextResponse.json({ success: false, message: 'Institution name is required.' }, { status: 400 });
      }
      const instType = (['school', 'college', 'university', 'polytechnic'].includes(body.institution_type)
        ? body.institution_type
        : 'college') as 'school' | 'college' | 'university' | 'polytechnic';
      const status = (body.status === 'inactive' ? 'inactive' : 'active') as 'active' | 'inactive';

      const payload = {
        name,
        institution_type: instType,
        city: optStr(body.city),
        state: optStr(body.state),
        contact_person: optStr(body.contact_person),
        contact_email: optStr(body.contact_email),
        contact_phone: optStr(body.contact_phone),
        website_url: optStr(body.website_url),
        status,
        notes: optStr(body.notes),
        updated_at: new Date().toISOString(),
      };

      const res = body.id
        ? await client.from('institutions').update(payload).eq('id', body.id).select().single()
        : await client
            .from('institutions')
            .insert({ ...payload, created_by: auth.adminUser.id })
            .select()
            .single();

      if (res.error) {
        return NextResponse.json({ success: false, message: res.error.message }, { status: 400 });
      }

      await logAdminActivity({
        adminId: auth.adminUser.id,
        adminEmail: auth.adminUser.email,
        action: body.id ? 'update' : 'create',
        entityType: 'institution',
        entityId: res.data.id,
        details: { name, institution_type: instType, status },
      });

      return NextResponse.json({ success: true, institution: res.data });
    }

    // 3. Approve & Enroll Participant under Institutional Program + Institution Association
    if (entity === 'participant') {
      const cleanEmail = normalizeEmail(body.user_email);
      const institutionalProgramId = optStr(body.institutional_program_id);
      const institutionId = optStr(body.institution_id);
      let institutionName = optStr(body.institution_name);
      const requestedStatus = (body.status || 'active') as EnrollmentStatus;
      const sourceEnquiryId = optStr(body.source_enquiry_id);
      const notes = optStr(body.notes);

      if (!cleanEmail || !institutionalProgramId) {
        return NextResponse.json(
          { success: false, message: 'Verified learner email and target institutional program are required.' },
          { status: 400 }
        );
      }
      if (!VALID_STATUSES.includes(requestedStatus)) {
        return NextResponse.json({ success: false, message: 'Invalid enrollment status.' }, { status: 400 });
      }

      if (institutionId && !institutionName) {
        const { data: instRow } = await client
          .from('institutions')
          .select('name')
          .eq('id', institutionId)
          .maybeSingle();
        if (instRow?.name) institutionName = instRow.name;
      }

      const { data: userProfile } = await client
        .from('user_profiles')
        .select('id, email, email_confirmed')
        .eq('email', cleanEmail)
        .maybeSingle();

      if (!userProfile) {
        return NextResponse.json(
          {
            success: false,
            message: `${cleanEmail} must register a HydroSync account before being enrolled in an institutional program.`,
          },
          { status: 400 }
        );
      }

      const baseEnrollPayload = {
        user_id: userProfile.id,
        user_email: userProfile.email,
        program_type: 'institutional_program' as const,
        institutional_program_id: institutionalProgramId,
        source_application_type: sourceEnquiryId ? ('institutional_enquiry' as const) : ('direct_admin' as const),
        source_application_id: sourceEnquiryId,
        status: requestedStatus,
        approved_by: auth.adminUser.id,
        approved_by_email: auth.adminUser.email,
        notes: institutionName ? `${notes ? `${notes} · ` : ''}Institution: ${institutionName}` : notes,
      };

      const extendedEnrollPayload = {
        ...baseEnrollPayload,
        ...(institutionId ? { institution_id: institutionId } : {}),
        ...(institutionName ? { institution_name: institutionName } : {}),
      };

      let enrRes = await client.from('enrollments').insert(extendedEnrollPayload).select().single();
      if (enrRes.error && (institutionId || institutionName)) {
        enrRes = await client.from('enrollments').insert(baseEnrollPayload).select().single();
      }

      if (enrRes.error) {
        return NextResponse.json({ success: false, message: enrRes.error.message }, { status: 400 });
      }

      const syncRes = await syncInstitutionalEnrollmentRecord(client, {
        userId: userProfile.id,
        userEmail: userProfile.email,
        institutionalProgramId,
        institutionId,
        institutionName,
        status: requestedStatus,
        approvedBy: auth.adminUser.id,
        approvedByEmail: auth.adminUser.email,
        notes: baseEnrollPayload.notes,
      });

      if (sourceEnquiryId) {
        await client
          .from('institutional_enquiries')
          .update({ status: 'active' })
          .eq('id', sourceEnquiryId);
      }

      await logAdminActivity({
        adminId: auth.adminUser.id,
        adminEmail: auth.adminUser.email,
        action: 'create_institutional_enrollment',
        entityType: 'training_enrollment',
        entityId: syncRes.trainingEnrollment?.id || enrRes.data.id,
        details: {
          learner_email: userProfile.email,
          institutional_program_id: institutionalProgramId,
          institution_id: institutionId,
          institution_name: institutionName,
          status: requestedStatus,
        },
      });

      return NextResponse.json({
        success: true,
        enrollment: enrRes.data,
        trainingEnrollment: syncRes.trainingEnrollment,
      });
    }

    return NextResponse.json({ success: false, message: 'Unknown entity type.' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get('entity') || 'program';
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ success: false, message: 'ID required.' }, { status: 400 });
  }

  const client = await getAdminDbClient();
  const table = entity === 'institution' ? 'institutions' : 'institutional_programs';
  const { error } = await client.from(table as any).delete().eq('id', id);

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  if (table === 'institutional_programs') {
    await client.from('training_programs').delete().eq('legacy_institutional_id', id);
    revalidatePath('/for-schools');
    revalidatePath('/for-colleges');
  }

  return NextResponse.json({ success: true });
}
