import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import {
  toSlug,
  optStr,
  optNum,
  optDate,
  normalizeStatus,
  validatePublishRequirements,
} from '@/lib/cms/validators';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession();
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const { data: event, error } = await client
      .from('events')
      .select('*')
      .or(`id.eq.${id},slug.eq.${id}`)
      .single();

    if (error || !event) {
      return NextResponse.json({ success: false, message: 'Event not found' }, { status: 404 });
    }

    const { data: registrations } = await client
      .from('event_registrations')
      .select('*')
      .or(`event_or_class.eq.${event.title},event_or_class.eq.${event.slug}`)
      .order('created_at', { ascending: false });

    return NextResponse.json({ success: true, event, registrations: registrations || [] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'content_editor']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const status = normalizeStatus(body.status, Boolean(body.is_open));
    const valError = validatePublishRequirements('event', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const title = optStr(body.title)!;
    const slug = optStr(body.slug) || toSlug(title);

    const { data, error } = await client
      .from('events')
      .update({
        title,
        slug: slug.toLowerCase(),
        event_type: optStr(body.event_type),
        start_date: optDate(body.start_date),
        end_date: optDate(body.end_date),
        registration_deadline: optDate(body.registration_deadline),
        venue: optStr(body.venue),
        mode: optStr(body.mode),
        cover_image_url: optStr(body.cover_image_url),
        registration_link: optStr(body.registration_link),
        speaker_name: optStr(body.speaker_name),
        speaker_title: optStr(body.speaker_title),
        description: optStr(body.description),
        max_seats: optNum(body.max_seats),
        is_open: body.is_open !== undefined ? Boolean(body.is_open) : status === 'published',
        status,
        updated_by: auth.adminUser.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    revalidatePath('/events');
    revalidatePath('/');

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update',
      entityType: 'event',
      entityId: id,
      details: { title: data.title, status },
    });

    return NextResponse.json({ success: true, event: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const { error } = await client.from('events').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    revalidatePath('/events');
    revalidatePath('/');

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'delete',
      entityType: 'event',
      entityId: id,
    });

    return NextResponse.json({ success: true, message: 'Event deleted' });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
