import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { optStr, optNum, optArr, optDate, sanitizeTeamVisibility, normalizeStatus, validatePublishRequirements } from '@/lib/cms/validators';

export async function GET() {
  const auth = await verifyAdminSession();
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();

  try {
    const { data, error } = await client
      .from('team_members')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, team: data || [] });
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
    const status = normalizeStatus(body.status, Boolean(body.is_active));
    const valError = validatePublishRequirements('team', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const { data, error } = await client
      .from('team_members')
      .insert({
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
