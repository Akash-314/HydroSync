import { NextRequest, NextResponse } from 'next/server';
import { createAdminServerClient } from '@/lib/supabase/server-auth';

export async function POST(req: NextRequest) {
  try {
    const { email, password, fullName } = await req.json();

    if (!email || !password || !fullName) {
      return NextResponse.json(
        { success: false, message: 'Full name, email, and password are required.' },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(fullName).trim();

    if (cleanName.length < 2) {
      return NextResponse.json(
        { success: false, message: 'Please enter your full name (at least 2 characters).' },
        { status: 400 }
      );
    }

    if (String(password).length < 8) {
      return NextResponse.json(
        { success: false, message: 'Password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const supabase = await createAdminServerClient();

    // Public registration creates an ordinary user account immediately (one-time registration, no email confirmation).
    // Never accept role fields from the client and never grant administrative privileges.
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: cleanEmail,
      password: String(password),
      options: {
        data: {
          full_name: cleanName,
        },
      },
    });

    if (authError || !authData.user) {
      const msg = authError?.message || 'Failed to register account.';
      return NextResponse.json({ success: false, message: msg }, { status: 400 });
    }

    // Supabase returns an empty identities array when an email already exists
    if (Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
      return NextResponse.json(
        {
          success: false,
          code: 'already_registered',
          message: 'An account with this email already exists. Please sign in or reset your password.',
        },
        { status: 409 }
      );
    }

    // Ensure session is established immediately without email confirmation
    let hasSession = Boolean(authData.session);
    if (!hasSession) {
      const { data: signInData } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: String(password),
      });
      hasSession = Boolean(signInData?.session);
    }

    return NextResponse.json({
      success: true,
      requiresEmailConfirmation: false,
      message: hasSession
        ? 'Account registered and signed in.'
        : 'Account created! You can now sign in with your email and password.',
      user: {
        id: authData.user.id,
        email: cleanEmail,
        fullName: cleanName,
        role: 'learner',
      },
      redirect: hasSession ? '/portal' : '/login',
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Server error during registration';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
