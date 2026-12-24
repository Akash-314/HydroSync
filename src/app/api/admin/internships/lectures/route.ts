import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { optStr, optNum } from '@/lib/cms/validators';
import { validateExternalVideoUrl } from '@/lib/supabase/services/internship-access';
import type { ContentStatus } from '@/lib/supabase/types';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();
  const { searchParams } = new URL(req.url);
  const programId = searchParams.get('programId');
  const batchId = searchParams.get('batchId');

  try {
    let query = client
      .from('recorded_lectures')
      .select('*')
      .not('internship_program_id', 'is', null)
      .order('module_number', { ascending: true })
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (programId) query = query.eq('internship_program_id', programId);
    if (batchId) query = query.eq('internship_batch_id', batchId);

    const [lecturesRes, programsRes, batchesRes, cyclesRes] = await Promise.all([
      query,
      client.from('internship_programs').select('id, title, slug, cycle_id, status').order('title', { ascending: true }),
      client
        .from('internship_batches')
        .select('id, program_id, cycle_id, batch_name, start_date, is_active')
        .order('start_date', { ascending: true }),
      client
        .from('internship_cycles')
        .select('id, name, season, cycle_year')
        .order('cycle_year', { ascending: false }),
    ]);

    if (lecturesRes.error) {
      return NextResponse.json({ success: false, message: lecturesRes.error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      lectures: lecturesRes.data || [],
      programs: programsRes.data || [],
      batches: batchesRes.data || [],
      cycles: cyclesRes.data || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const title = optStr(body?.title);
    const internshipProgramId = optStr(body?.internship_program_id);
    const internshipBatchId = optStr(body?.internship_batch_id);
    let internshipCycleId = optStr(body?.internship_cycle_id);
    const videoUrl = optStr(body?.video_url);
    const status = ((optStr(body?.status) || 'draft') as ContentStatus);

    if (!title || title.length < 2) {
      return NextResponse.json({ success: false, message: 'Lecture title is required (min 2 chars).' }, { status: 400 });
    }
    if (!internshipProgramId) {
      return NextResponse.json(
        { success: false, message: 'Every internship lecture must be associated with an internship program.' },
        { status: 400 }
      );
    }

    const urlErr = validateExternalVideoUrl(videoUrl);
    if (urlErr) {
      return NextResponse.json({ success: false, message: urlErr }, { status: 400 });
    }

    // Derive cycle from batch or program if not supplied explicitly
    if (!internshipCycleId && internshipBatchId) {
      const { data: b } = await client
        .from('internship_batches')
        .select('cycle_id')
        .eq('id', internshipBatchId)
        .maybeSingle();
      if (b?.cycle_id) internshipCycleId = b.cycle_id;
    }
    if (!internshipCycleId) {
      const { data: p } = await client
        .from('internship_programs')
        .select('cycle_id')
        .eq('id', internshipProgramId)
        .maybeSingle();
      if (p?.cycle_id) internshipCycleId = p.cycle_id;
    }

    const basePayload = {
      title,
      description: optStr(body?.description),
      internship_program_id: internshipProgramId,
      internship_cycle_id: internshipCycleId,
      internship_batch_id: internshipBatchId,
      module_number: optNum(body?.module_number) ?? 1,
      duration_minutes: optNum(body?.duration_minutes),
      video_url: videoUrl,
      resource_bucket: optStr(body?.resource_path) ? 'lecture-resources' : null,
      resource_path: optStr(body?.resource_path),
      resource_title: optStr(body?.resource_title),
      access_scope: 'enrolled_only' as const,
      display_order: optNum(body?.display_order) ?? 0,
      status,
      is_published: status === 'published',
      created_by: auth.adminUser.id,
    };

    const thumbnailUrl = optStr(body?.thumbnail_url);
    const extendedPayload = thumbnailUrl
      ? { ...basePayload, thumbnail_url: thumbnailUrl }
      : basePayload;

    let res = await client.from('recorded_lectures').insert(extendedPayload).select().single();
    if (res.error && thumbnailUrl) {
      res = await client.from('recorded_lectures').insert(basePayload).select().single();
    }

    if (res.error) {
      return NextResponse.json({ success: false, message: res.error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'create',
      entityType: 'recorded_lecture',
      entityId: res.data.id,
      details: {
        title,
        internship_program_id: internshipProgramId,
        internship_batch_id: internshipBatchId,
        status,
      },
    });

    revalidatePath('/portal');
    revalidatePath('/portal/recorded-lectures');

    return NextResponse.json({ success: true, lecture: res.data });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const id = optStr(body?.id);
    const title = optStr(body?.title);
    const internshipProgramId = optStr(body?.internship_program_id);
    const internshipBatchId = optStr(body?.internship_batch_id);
    let internshipCycleId = optStr(body?.internship_cycle_id);
    const videoUrl = optStr(body?.video_url);
    const status = ((optStr(body?.status) || 'draft') as ContentStatus);

    if (!id) return NextResponse.json({ success: false, message: 'Lecture ID required.' }, { status: 400 });
    if (!title || title.length < 2) {
      return NextResponse.json({ success: false, message: 'Lecture title is required.' }, { status: 400 });
    }
    if (!internshipProgramId) {
      return NextResponse.json({ success: false, message: 'Internship program is required.' }, { status: 400 });
    }

    const urlErr = validateExternalVideoUrl(videoUrl);
    if (urlErr) return NextResponse.json({ success: false, message: urlErr }, { status: 400 });

    if (!internshipCycleId && internshipBatchId) {
      const { data: b } = await client
        .from('internship_batches')
        .select('cycle_id')
        .eq('id', internshipBatchId)
        .maybeSingle();
      if (b?.cycle_id) internshipCycleId = b.cycle_id;
    }

    const baseUpdates = {
      title,
      description: optStr(body?.description),
      internship_program_id: internshipProgramId,
      internship_cycle_id: internshipCycleId,
      internship_batch_id: internshipBatchId,
      module_number: optNum(body?.module_number) ?? 1,
      duration_minutes: optNum(body?.duration_minutes),
      video_url: videoUrl,
      resource_bucket: optStr(body?.resource_path) ? 'lecture-resources' : null,
      resource_path: optStr(body?.resource_path),
      resource_title: optStr(body?.resource_title),
      access_scope: 'enrolled_only' as const,
      display_order: optNum(body?.display_order) ?? 0,
      status,
      is_published: status === 'published',
      updated_at: new Date().toISOString(),
    };

    const thumbnailUrl = body?.thumbnail_url !== undefined ? optStr(body.thumbnail_url) : undefined;
    const extendedUpdates =
      thumbnailUrl !== undefined ? { ...baseUpdates, thumbnail_url: thumbnailUrl } : baseUpdates;

    let res = await client
      .from('recorded_lectures')
      .update(extendedUpdates)
      .eq('id', id)
      .select()
      .single();

    if (res.error && thumbnailUrl !== undefined) {
      res = await client.from('recorded_lectures').update(baseUpdates).eq('id', id).select().single();
    }

    if (res.error) {
      return NextResponse.json({ success: false, message: res.error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update',
      entityType: 'recorded_lecture',
      entityId: id,
      details: { title, status },
    });

    revalidatePath('/portal');
    revalidatePath('/portal/recorded-lectures');

    return NextResponse.json({ success: true, lecture: res.data });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const id = new URL(req.url).searchParams.get('id');
  if (!id) {
    return NextResponse.json({ success: false, message: 'Lecture ID required.' }, { status: 400 });
  }

  const client = await getAdminDbClient();
  const { error } = await client.from('recorded_lectures').delete().eq('id', id);
  if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });

  await logAdminActivity({
    adminId: auth.adminUser.id,
    adminEmail: auth.adminUser.email,
    action: 'delete',
    entityType: 'recorded_lecture',
    entityId: id,
  });

  revalidatePath('/portal');
  revalidatePath('/portal/recorded-lectures');

  return NextResponse.json({ success: true });
}
