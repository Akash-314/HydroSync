import { NextRequest, NextResponse } from 'next/server';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { isAuthorizedAdminEmail, normalizeEmail } from '@/lib/supabase/admin-allowlist';

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ success: false, message: 'Email address is required.' }, { status: 400 });
    }

    const cleanEmail = normalizeEmail(email);

    if (!isAuthorizedAdminEmail(cleanEmail)) {
      // Return generic success-like message or 403 without disclosing allowlist
      return NextResponse.json({
        success: true,
        message: 'If this account is authorized, a password recovery link has been dispatched.',
      });
    }

    const supabase = await createAdminServerClient();
    const origin = req.nextUrl.origin || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${origin}/auth/callback?next=/admin/reset-password`,
    });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: 'If this account is authorized, a password recovery link has been dispatched.',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
