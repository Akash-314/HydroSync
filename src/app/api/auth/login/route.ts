import { NextRequest, NextResponse } from 'next/server';
import { createAdminServerClient } from '@/lib/supabase/server-auth';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const supabase = await createAdminServerClient();

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: String(password),
    });

    if (authError || !authData.user) {
      const rawMsg = authError?.message || 'Invalid email or password.';
      const isUnconfirmed =
        rawMsg.toLowerCase().includes('email not confirmed') ||
        (authError as { code?: string } | null)?.code === 'email_not_confirmed';

      if (isUnconfirmed) {
        return NextResponse.json(
          {
            success: false,
            code: 'email_confirmation_pending_in_supabase',
            message:
              'This account was created while Supabase email confirmation was active. Run migration 20261224000000 and turn off Confirm Email in Supabase Auth Providers.',
          },
          { status: 403 }
        );
      }

      return NextResponse.json(
        { success: false, code: 'invalid_credentials', message: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const { verifyPublicUserSession } = await import('@/lib/supabase/auth-guard');
    const sessionCheck = await verifyPublicUserSession();

    return NextResponse.json({
      success: true,
      message: 'Signed in successfully.',
      user: {
        id: authData.user.id,
        email: authData.user.email,
        fullName:
          typeof authData.user.user_metadata?.full_name === 'string' &&
          authData.user.user_metadata.full_name.trim().length > 0
            ? authData.user.user_metadata.full_name.trim()
            : cleanEmail.split('@')[0],
        role: sessionCheck.role,
      },
      canAccessManagement: sessionCheck.canAccessManagement,
      isInstructor: sessionCheck.isInstructor,
      redirect: '/portal',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Authentication error.';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
