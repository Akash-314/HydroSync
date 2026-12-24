import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { optStr, optNum, optArr, optDate, sanitizeTeamVisibility, normalizeStatus, validatePublishRequirements } from '@/lib/cms/validators';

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
    const { data, error } = await client
      .from('team_members')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, message: 'Team member not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, member: data });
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
    const status = normalizeStatus(body.status, Boolean(body.is_active));
    const valError = validatePublishRequirements('team', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const { data, error } = await client
      .from('team_members')
      .update({
        full_name: optStr(body.full_name)!,
        role: optStr(body.role),
        department: optStr(body.department),
        bio: optStr(body.bio),
        avatar_url: optStr(body.avatar_url),
        linkedin_url: optStr(body.linkedin_url),
        email: optStr(body.email),
        phone: optStr(body.phone),
        joining_date: optDate(body.joining_date),
        address: optStr(body.address),
        field_visibility: sanitizeTeamVisibility(body.field_visibility),
        skills: optArr(body.skills),
        social_links: body.social_links && typeof body.social_links === 'object' ? body.social_links : {},
        display_order: optNum(body.display_order) ?? 0,
        status,
        is_active: status === 'published',
        updated_by: auth.adminUser.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update',
      resourceType: 'team_member',
      resourceId: data.id,
      details: { full_name: data.full_name, role: data.role, status },
    });

    try {
      revalidatePath('/team');
      revalidatePath('/about');
    } catch {}

    return NextResponse.json({ success: true, member: data });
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
    const { error } = await client.from('team_members').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'delete',
      resourceType: 'team_member',
      resourceId: id,
    });

    try {
      revalidatePath('/team');
      revalidatePath('/about');
    } catch {}

    return NextResponse.json({ success: true, message: 'Team member removed' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
