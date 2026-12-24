import { NextRequest, NextResponse } from 'next/server';
import { createAdminServerClient } from '@/lib/supabase/server-auth';

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();

    if (!email || typeof email !== 'string') {
      return NextResponse.json(
        { success: false, message: 'A valid email address is required.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    const supabase = await createAdminServerClient();

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
      },
    });

    if (error) {
      return NextResponse.json(
        {
          success: false,
          message: error.message || 'Could not resend confirmation email. Please wait a moment and try again.',
        },
        { status: error.status || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Verification email dispatched. Please check your inbox and spam folder for the confirmation link.',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to resend confirmation email.';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
