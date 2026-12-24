import { NextRequest, NextResponse } from 'next/server';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { isAuthorizedAdminEmail, normalizeEmail } from '@/lib/supabase/admin-allowlist';

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();

    if (!email || typeof email !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Email address is required.' },
        { status: 400 }
      );
    }

    const cleanEmail = normalizeEmail(email);

    // Do not resend or disclose status for non-allowlisted emails on the management route
    if (!isAuthorizedAdminEmail(cleanEmail)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Access denied. Only authorized management accounts can request verification from this portal.',
        },
        { status: 403 }
      );
    }

    const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    const supabase = await createAdminServerClient();

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=/admin`,
      },
    });

    if (error) {
      return NextResponse.json(
        {
          success: false,
          message: error.message || 'Failed to resend confirmation email. Please wait a minute before retrying.',
        },
        { status: error.status || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Confirmation email sent. Open your inbox (and spam folder) and click the verification link before signing in.',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
