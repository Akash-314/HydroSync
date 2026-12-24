import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { isAuthorizedAdminEmail, normalizeEmail } from '@/lib/supabase/admin-allowlist';
import { getSupabaseAdminClient } from '@/lib/supabase/server';

export type ManagedPermission = 'owner' | 'admin' | 'internship_instructor' | 'learner';

export async function GET() {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json(
      { success: false, message: 'Forbidden: only administrators can manage user permissions.' },
      { status: auth.user ? 403 : 401 }
    );
  }

  const client = await getAdminDbClient();

  try {
    const [
      { data: managers, error: mgrErr },
      { data: instructors, error: instErr },
      { data: profiles },
      { data: internshipPrograms },
      { data: assignments },
    ] = await Promise.all([
      client.from('admin_users').select('*').order('created_at', { ascending: false }),
      client.from('instructors').select('*').order('created_at', { ascending: false }),
      client
        .from('user_profiles')
        .select('id, email, full_name, role, email_confirmed, created_at')
        .order('created_at', { ascending: false }),
      client
        .from('internship_programs')
        .select('id, title, slug, domain, status')
        .order('display_order', { ascending: true }),
      client
        .from('instructor_assignments')
        .select('id, instructor_id, program_type, internship_program_id, is_active')
        .eq('is_active', true),
    ]);

    if (mgrErr) return NextResponse.json({ success: false, message: mgrErr.message }, { status: 400 });
    if (instErr) return NextResponse.json({ success: false, message: instErr.message }, { status: 400 });

    const adminByEmail = new Map<string, any>();
    for (const m of managers || []) {
      adminByEmail.set(normalizeEmail(m.email), m);
    }

    const instByEmail = new Map<string, any>();
    for (const i of instructors || []) {
      instByEmail.set(normalizeEmail(i.email), i);
    }

    const assignedInternshipsByInst = new Map<string, string[]>();
    for (const a of assignments || []) {
      if (a.program_type === 'internship' && a.internship_program_id && a.instructor_id) {
        const list = assignedInternshipsByInst.get(a.instructor_id) || [];
        list.push(a.internship_program_id);
        assignedInternshipsByInst.set(a.instructor_id, list);
      }
    }

    // Merge user_profiles + any pre-invited records so admins see all users and effective roles
    const seenEmails = new Set<string>();
    const registeredUsers: Array<{
      id: string;
      email: string;
      full_name: string;
      permission: ManagedPermission;
      raw_profile_role: string;
      admin_record_id: string | null;
      instructor_record_id: string | null;
      specialization: string | null;
      assigned_internship_ids: string[];
      created_at: string;
    }> = [];

    for (const p of profiles || []) {
      const cleanEmail = normalizeEmail(p.email);
      seenEmails.add(cleanEmail);
      const adminRec = adminByEmail.get(cleanEmail);
      const instRec = instByEmail.get(cleanEmail);
      const isPrimaryOwner = isAuthorizedAdminEmail(cleanEmail);

      let permission: ManagedPermission = 'learner';
      if (isPrimaryOwner) {
        permission = 'owner';
      } else if (adminRec?.is_active) {
        permission = 'admin';
      } else if (instRec?.is_active || p.role === 'instructor') {
        permission = 'internship_instructor';
      } else if (p.role === 'manager' || p.role === 'owner') {
        permission = 'admin';
      }

      registeredUsers.push({
        id: p.id,
        email: cleanEmail,
        full_name: p.full_name || cleanEmail.split('@')[0],
        permission,
        raw_profile_role: p.role,
        admin_record_id: adminRec?.id || null,
        instructor_record_id: instRec?.id || null,
        specialization: instRec?.specialization || null,
        assigned_internship_ids: instRec?.id ? assignedInternshipsByInst.get(instRec.id) || [] : [],
        created_at: p.created_at,
      });
    }

    return NextResponse.json({
      success: true,
      currentAdminEmail: auth.adminUser.email,
      isOwner: auth.isOwner,
      users: managers || [],
      instructors: instructors || [],
      profiles: profiles || [],
      registeredUsers,
      internshipPrograms: internshipPrograms || [],
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json(
      { success: false, message: 'Forbidden: only administrators can assign user permissions.' },
      { status: auth.user ? 403 : 401 }
    );
  }

  try {
    const body = await req.json();
    const cleanEmail = normalizeEmail(body?.email);
    const rawName = String(body?.full_name || '').trim();
    const specialization = String(body?.specialization || '').trim() || 'Internship Instructor';
    const internshipProgramIds = Array.isArray(body?.internshipProgramIds)
      ? (body.internshipProgramIds as string[]).filter((v) => typeof v === 'string' && v.trim())
      : null;

    // Support both new `permission` and legacy `staffType` payloads
    let targetPermission: 'admin' | 'internship_instructor' | 'learner';
    if (body?.permission === 'admin' || body?.permission === 'internship_instructor' || body?.permission === 'learner') {
      targetPermission = body.permission;
    } else if (body?.staffType === 'instructor' || body?.role === 'instructor') {
      targetPermission = 'internship_instructor';
    } else {
      targetPermission = 'admin';
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ success: false, message: 'Valid email address is required.' }, { status: 400 });
    }
    if (isAuthorizedAdminEmail(cleanEmail)) {
      return NextResponse.json(
        { success: false, message: 'The primary Owner account permission cannot be modified.' },
        { status: 400 }
      );
    }

    const client = await getAdminDbClient();
    const serviceClient = getSupabaseAdminClient();

    const { data: existingProfile } = await client
      .from('user_profiles')
      .select('id, full_name')
      .eq('email', cleanEmail)
      .maybeSingle();

    const resolvedName =
      rawName.length >= 2
        ? rawName
        : existingProfile?.full_name || cleanEmail.split('@')[0];

    let linkedUserId = existingProfile?.id || null;
    let inviteDispatched = false;

    if (!linkedUserId && serviceClient) {
      const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
      const nextRoute = targetPermission === 'admin' ? '/admin' : targetPermission === 'internship_instructor' ? '/instructor' : '/portal';
      const { data: invited, error: inviteErr } = await serviceClient.auth.admin.inviteUserByEmail(
        cleanEmail,
        {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextRoute)}`,
          data: { full_name: resolvedName },
        }
      );
      if (!inviteErr && invited?.user?.id) {
        linkedUserId = invited.user.id;
        inviteDispatched = true;
      }
    }

    // Attempt atomic RPC first (enforced by 20261224000001_admin_users_role_management.sql)
    const rpcRes = await client.rpc('admin_assign_user_permission', {
      p_target_email: cleanEmail,
      p_permission: targetPermission,
      p_full_name: resolvedName,
      p_specialization: targetPermission === 'internship_instructor' ? specialization : null,
    });

    if (rpcRes.error && !rpcRes.error.message.includes('Could not find the function') && !rpcRes.error.code?.startsWith('PGRST')) {
      // Fallback to direct table sync below if legacy triggers exist, otherwise surface real error
      if (rpcRes.error.code === '42501') {
        return NextResponse.json({ success: false, message: rpcRes.error.message }, { status: 403 });
      }
    }

    let adminRecord: any = null;
    let instructorRecord: any = null;

    // Fallback/sync table records directly when RPC is unavailable on older remote schema
    if (rpcRes.error) {
      if (targetPermission === 'admin') {
        const { data, error } = await client
          .from('admin_users')
          .upsert(
            {
              id: linkedUserId || crypto.randomUUID(),
              auth_user_id: linkedUserId,
              email: cleanEmail,
              full_name: resolvedName,
              role: 'manager',
              is_active: true,
              invited_by: auth.adminUser.id,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'email' }
          )
          .select()
          .single();
        if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });
        adminRecord = data;
        await client.from('instructors').update({ is_active: false, updated_at: new Date().toISOString() }).eq('email', cleanEmail);
      } else if (targetPermission === 'internship_instructor') {
        await client.from('admin_users').delete().eq('email', cleanEmail);
        const { data, error } = await client
          .from('instructors')
          .upsert(
            {
              user_id: linkedUserId,
              email: cleanEmail,
              full_name: resolvedName,
              specialization,
              is_active: true,
              invited_by: auth.adminUser.id,
              invited_by_email: auth.adminUser.email,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'email' }
          )
          .select()
          .single();
        if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });
        instructorRecord = data;
      } else {
        await client.from('admin_users').delete().eq('email', cleanEmail);
        await client.from('instructors').update({ is_active: false, updated_at: new Date().toISOString() }).eq('email', cleanEmail);
        if (linkedUserId) {
          await client.from('user_profiles').update({ role: 'learner', updated_at: new Date().toISOString() }).eq('id', linkedUserId);
        }
      }
    }

    // Lookup instructor record ID if assigning specific internship programs
    if (targetPermission === 'internship_instructor') {
      if (!instructorRecord) {
        const { data: inst } = await client
          .from('instructors')
          .select('*')
          .eq('email', cleanEmail)
          .maybeSingle();
        instructorRecord = inst;
      }

      if (instructorRecord?.id && internshipProgramIds !== null) {
        await client
          .from('instructor_assignments')
          .delete()
          .eq('instructor_id', instructorRecord.id)
          .eq('program_type', 'internship');

        if (internshipProgramIds.length > 0) {
          await client.from('instructor_assignments').insert(
            internshipProgramIds.map((pid) => ({
              instructor_id: instructorRecord.id,
              program_type: 'internship',
              internship_program_id: pid,
              is_active: true,
              assigned_by: auth.adminUser!.id,
              assigned_by_email: auth.adminUser!.email,
            }))
          );
        }
      }
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: `assign_permission_${targetPermission}`,
      entityType: targetPermission === 'admin' ? 'admin_user' : targetPermission === 'internship_instructor' ? 'instructor' : 'user_profile',
      entityId: instructorRecord?.id || adminRecord?.id || linkedUserId || cleanEmail,
      details: {
        target_email: cleanEmail,
        permission: targetPermission,
        internship_program_ids: internshipProgramIds || [],
        inviteDispatched,
      },
    });

    revalidatePath('/admin/users');
    revalidatePath('/admin/team-access');
    revalidatePath('/instructor');

    const friendlyMsg =
      targetPermission === 'admin'
        ? `Admin permission granted to ${cleanEmail}.`
        : targetPermission === 'internship_instructor'
          ? `Internship Instructor permission granted to ${cleanEmail}.`
          : `Elevated permissions revoked; ${cleanEmail} is now an ordinary Learner.`;

    return NextResponse.json({
      success: true,
      permission: targetPermission,
      staffType: targetPermission === 'internship_instructor' ? 'instructor' : 'manager',
      user: adminRecord,
      instructor: instructorRecord,
      accountLinked: Boolean(linkedUserId),
      inviteDispatched,
      message: friendlyMsg,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
