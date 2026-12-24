import { NextRequest, NextResponse } from 'next/server';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { isAuthorizedAdminEmail, normalizeEmail } from '@/lib/supabase/admin-allowlist';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const cleanEmail = normalizeEmail(String(email));
    const isOwner = isAuthorizedAdminEmail(cleanEmail);

    const supabase = await createAdminServerClient();
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: String(password),
    });

    if (authError || !authData.user) {
      const rawMsg = authError?.message || 'Invalid credentials.';
      const isUnconfirmed =
        rawMsg.toLowerCase().includes('email not confirmed') ||
        (authError as { code?: string } | null)?.code === 'email_not_confirmed';

      if (isUnconfirmed) {
        return NextResponse.json(
          {
            success: false,
            code: 'email_confirmation_pending_in_supabase',
            message:
              'Account is blocked by Supabase Confirm Email setting. Run migration 20261224000000 and turn off Confirm Email in Supabase Auth Providers.',
          },
          { status: 403 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          code: 'invalid_credentials',
          message: 'Invalid email or password. Check your password or use Forgot Password to recover access.',
        },
        { status: 401 }
      );
    }

    // Verify Owner allowlist OR explicitly invited active Manager membership
    const dbClient = await getAdminDbClient();
    const verifiedEmail = normalizeEmail(authData.user.email);
    const { data: existingAdmin } = await dbClient
      .from('admin_users')
      .select('*')
      .or(`id.eq.${authData.user.id},auth_user_id.eq.${authData.user.id},email.eq.${verifiedEmail}`)
      .maybeSingle();

    const isInvitedManager = Boolean(
      existingAdmin &&
      existingAdmin.is_active &&
      (existingAdmin.role === 'owner' || existingAdmin.role === 'manager')
    );

    if (!isOwner && !isInvitedManager) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          success: false,
          code: 'access_denied',
          message: 'Access denied. This account is not authorized to access the management portal.',
        },
        { status: 403 }
      );
    }

    if (existingAdmin && !existingAdmin.is_active && !isOwner) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          success: false,
          code: 'account_disabled',
          message: 'Access denied. This management account has been deactivated.',
        },
        { status: 403 }
      );
    }

    const displayName =
      existingAdmin?.full_name ||
      (typeof authData.user.user_metadata?.full_name === 'string' &&
      authData.user.user_metadata.full_name.trim().length >= 2
        ? authData.user.user_metadata.full_name.trim()
        : 'HydroSync Owner');

    let syncedAdmin = existingAdmin;
    if (isOwner) {
      const { data } = await dbClient
        .from('admin_users')
        .upsert(
          {
            id: authData.user.id,
            auth_user_id: authData.user.id,
            email: verifiedEmail,
            full_name: displayName,
            role: 'owner',
            is_active: true,
            last_sign_in_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'email' }
        )
        .select()
        .maybeSingle();
      syncedAdmin = data || existingAdmin;
    } else if (existingAdmin) {
      const { data } = await dbClient
        .from('admin_users')
        .update({
          auth_user_id: authData.user.id,
          last_sign_in_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingAdmin.id)
        .select()
        .maybeSingle();
      syncedAdmin = data || existingAdmin;
    }

    await logAdminActivity({
      adminId: authData.user.id,
      adminEmail: verifiedEmail,
      action: 'login',
      entityType: 'auth',
      details: { role: isOwner ? 'owner' : 'manager' },
    });

    return NextResponse.json({
      success: true,
      message: 'Authentication successful.',
      user: {
        id: authData.user.id,
        email: authData.user.email,
        fullName: syncedAdmin?.full_name || displayName,
        role: isOwner ? 'owner' : 'manager',
      },
      redirect: '/admin',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server authentication error.';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
