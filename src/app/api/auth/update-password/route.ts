import { NextRequest, NextResponse } from 'next/server';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { isAuthorizedAdminEmail } from '@/lib/supabase/admin-allowlist';

export async function POST(req: NextRequest) {
  try {
    const { password } = await req.json();

    if (!password || typeof password !== 'string' || password.length < 8) {
      return NextResponse.json(
        { success: false, message: 'Password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const supabase = await createAdminServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { success: false, message: 'Recovery session expired or missing. Please request a new password reset email.' },
        { status: 401 }
      );
    }

    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      return NextResponse.json(
        { success: false, message: updateError.message || 'Unable to update password.' },
        { status: 400 }
      );
    }

    const isAllowlisted = isAuthorizedAdminEmail(user.email);

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully.',
      redirect: isAllowlisted ? '/admin/login' : '/login',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
