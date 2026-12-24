import { NextRequest, NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { isAuthorizedAdminEmail } from '@/lib/supabase/admin-allowlist';

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return '/';
  }
  return rawNext;
}

export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const rawNext = searchParams.get('next');
  const nextPath = sanitizeNextPath(rawNext);
  const errorDesc = searchParams.get('error_description') || searchParams.get('error');

  if (errorDesc) {
    const targetLogin = nextPath.startsWith('/admin') ? '/admin/login' : '/login';
    return NextResponse.redirect(
      `${origin}${targetLogin}?error=${encodeURIComponent(errorDesc)}`
    );
  }

  const supabase = await createAdminServerClient();
  let verificationError: string | null = null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      verificationError = error.message;
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error) {
      verificationError = error.message;
    }
  } else {
    verificationError = 'Invalid or incomplete confirmation link.';
  }

  if (verificationError) {
    const targetLogin = nextPath.startsWith('/admin') ? '/admin/login' : '/login';
    return NextResponse.redirect(
      `${origin}${targetLogin}?error=${encodeURIComponent(verificationError)}`
    );
  }

  // Password recovery links route cleanly to the reset password view
  if (type === 'recovery' || nextPath === '/reset-password' || nextPath === '/admin/reset-password') {
    const resetTarget = nextPath.startsWith('/admin') ? '/admin/reset-password' : '/reset-password';
    return NextResponse.redirect(`${origin}${resetTarget}`);
  }

  // Inspect verified user server-side
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && isAuthorizedAdminEmail(user.email) && nextPath.startsWith('/admin')) {
    return NextResponse.redirect(`${origin}/admin`);
  }

  // Never allow non-allowlisted users into /admin via callback redirect
  const safeRedirect = nextPath.startsWith('/admin') ? '/portal' : nextPath === '/' ? '/portal' : nextPath;
  return NextResponse.redirect(`${origin}${safeRedirect}`);
}
