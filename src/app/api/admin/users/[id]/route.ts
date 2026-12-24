import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { isAuthorizedAdminEmail } from '@/lib/supabase/admin-allowlist';
import type { InsertAdminUser, InstructorRow } from '@/lib/supabase/types';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json(
      { success: false, message: 'Forbidden: only administrators can modify staff permissions.' },
      { status: auth.user ? 403 : 401 }
    );
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const staffType: 'manager' | 'instructor' =
      body?.staffType === 'instructor' ? 'instructor' : 'manager';

    if (staffType === 'instructor') {
      const updates: Partial<InstructorRow> = { updated_at: new Date().toISOString() };
      if (typeof body?.is_active === 'boolean') updates.is_active = body.is_active;
      if (typeof body?.specialization === 'string') updates.specialization = body.specialization.trim() || null;

      const { data, error } = await client
        .from('instructors')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });

      await logAdminActivity({
        adminId: auth.adminUser.id,
        adminEmail: auth.adminUser.email,
        action: 'update_instructor',
        entityType: 'instructor',
        entityId: id,
        details: updates,
      });

      return NextResponse.json({ success: true, instructor: data });
    }

    // Manager record update
    const { data: targetUser } = await client
      .from('admin_users')
      .select('id, email, role')
      .eq('id', id)
      .maybeSingle();

    if (!targetUser) {
      return NextResponse.json({ success: false, message: 'Membership record not found.' }, { status: 404 });
    }

    if (isAuthorizedAdminEmail(targetUser.email)) {
      return NextResponse.json(
        { success: false, message: 'Primary Owner membership cannot be deactivated or downgraded.' },
        { status: 400 }
      );
    }

    const updates: Partial<InsertAdminUser> = {
      role: 'manager',
      updated_at: new Date().toISOString(),
    };
    if (typeof body?.is_active === 'boolean') updates.is_active = body.is_active;

    const { data, error } = await client
      .from('admin_users')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update_manager',
      entityType: 'admin_user',
      entityId: id,
      details: updates,
    });

    return NextResponse.json({ success: true, user: data });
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
    return NextResponse.json(
      { success: false, message: 'Forbidden: only administrators can revoke permissions.' },
      { status: auth.user ? 403 : 401 }
    );
  }

  const { id } = await params;
  const staffType = new URL(req.url).searchParams.get('type') === 'instructor' ? 'instructor' : 'manager';
  const client = await getAdminDbClient();

  try {
    if (staffType === 'instructor') {
      const { error } = await client.from('instructors').delete().eq('id', id);
      if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });

      await logAdminActivity({
        adminId: auth.adminUser.id,
        adminEmail: auth.adminUser.email,
        action: 'revoke_instructor',
        entityType: 'instructor',
        entityId: id,
      });

      return NextResponse.json({ success: true, message: 'Instructor removed' });
    }

    const { data: targetUser } = await client
      .from('admin_users')
      .select('id, email')
      .eq('id', id)
      .maybeSingle();

    if (targetUser && isAuthorizedAdminEmail(targetUser.email)) {
      return NextResponse.json(
        { success: false, message: 'Cannot delete the primary Owner account.' },
        { status: 400 }
      );
    }

    const { error } = await client.from('admin_users').delete().eq('id', id);
    if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'revoke_manager',
      entityType: 'admin_user',
      entityId: id,
    });

    revalidatePath('/admin/users');
    revalidatePath('/admin/team-access');
    revalidatePath('/instructor');

    return NextResponse.json({ success: true, message: 'Manager removed' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
