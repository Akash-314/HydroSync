import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { optStr, optNum, normalizeStatus, validatePublishRequirements } from '@/lib/cms/validators';

export async function GET() {
  const auth = await verifyAdminSession();
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();

  try {
    const { data, error } = await client
      .from('gallery_items')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, items: data || [] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'content_editor']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const status = normalizeStatus(body.status, Boolean(body.is_published));
    const valError = validatePublishRequirements('gallery', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const destinationUrl = optStr(body.destination_url);

    const { data, error } = await client
      .from('gallery_items')
      .insert({
        title: optStr(body.title)!,
        category: optStr(body.category),
        image_url: optStr(body.image_url),
        video_url: optStr(body.video_url),
        destination_url: destinationUrl,
        destination_type: destinationUrl ? 'google_drive' : 'none',
        destination_label: optStr(body.destination_label),
        caption: optStr(body.caption),
        alt_text: optStr(body.alt_text),
        display_order: optNum(body.display_order) ?? 0,
        status,
        is_published: status === 'published',
        created_by: auth.adminUser.id,
        updated_by: auth.adminUser.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'create',
      resourceType: 'gallery_item',
      resourceId: data.id,
      details: { title: data.title, status },
    });

    try {
      revalidatePath('/gallery');
    } catch {}

    return NextResponse.json({ success: true, item: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
