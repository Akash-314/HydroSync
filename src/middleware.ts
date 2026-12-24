import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isAuthorizedAdminEmail } from '@/lib/supabase/admin-allowlist';

const PUBLIC_ADMIN_PATHS = ['/admin/login', '/admin/reset-password'];
const PUBLIC_ADMIN_API_PATHS = [
  '/api/admin/auth/login',
  '/api/admin/auth/logout',
  '/api/admin/auth/reset-password',
  '/api/admin/auth/resend-confirmation',
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-pathname', pathname);

  let response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  if (!supabaseUrl || !supabaseKey) {
    if (pathname.startsWith('/admin') && !PUBLIC_ADMIN_PATHS.includes(pathname)) {
      return NextResponse.redirect(new URL('/admin/login', req.url));
    }
    return response;
  }

  const isAdminPage = pathname.startsWith('/admin');
  const isAdminApi = pathname.startsWith('/api/admin');
  const isInstructorPage = pathname.startsWith('/instructor');
  const isInstructorApi = pathname.startsWith('/api/instructor');
  const isAccountPage = pathname.startsWith('/account');
  const isPortalPage = pathname.startsWith('/portal');
  const hasAuthCookie = req.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-') && c.value && c.value.length > 10);

  // Skip remote auth verification on completely unauthenticated public marketing pages
  if (!isAdminPage && !isAdminApi && !isInstructorPage && !isInstructorApi && !isAccountPage && !isPortalPage && !hasAuthCookie) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
        response = NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always use getUser() for server-verified token validation & cookie refresh
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const normalizedEmail = (user?.email || '').trim().toLowerCase();
  const isOwner = Boolean(user) && isAuthorizedAdminEmail(normalizedEmail);

  let isInvitedManager = false;
  let isActiveInstructor = false;

  if (user && !isOwner && (isAdminPage || isAdminApi || isInstructorPage || isInstructorApi)) {
    const { data: adminRow } = await supabase
      .from('admin_users')
      .select('role, is_active')
      .or(`id.eq.${user!.id},auth_user_id.eq.${user!.id},email.eq.${normalizedEmail}`)
      .eq('is_active', true)
      .maybeSingle();

    isInvitedManager = Boolean(
      adminRow && (adminRow.role === 'owner' || adminRow.role === 'manager' || adminRow.role === 'admin' || adminRow.role === 'super_admin')
    );

    if (!isInvitedManager && (isInstructorPage || isInstructorApi)) {
      const { data: instRow } = await supabase
        .from('instructors')
        .select('id, is_active')
        .or(`user_id.eq.${user!.id},email.eq.${normalizedEmail}`)
        .eq('is_active', true)
        .maybeSingle();

      isActiveInstructor = Boolean(instRow);
    }
  }

  const isVerifiedAdmin = isOwner || isInvitedManager;

  // Admin-only routes (User Role & Permission Control: strictly admins only, never learners/instructors)
  const isOwnerOnlyRoute = pathname.startsWith('/admin/team-access');
  const isAdminOnlyUsersRoute =
    pathname.startsWith('/admin/users') || pathname.startsWith('/api/admin/users');

  // 1. Protect all /api/admin/* endpoints
  if (isAdminApi && !PUBLIC_ADMIN_API_PATHS.includes(pathname)) {
    if (!user) {
      return NextResponse.json(
        { success: false, message: 'Authentication required.' },
        { status: 401 }
      );
    }
    if (!isVerifiedAdmin || (isOwnerOnlyRoute && !isOwner)) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: unauthorized access.' },
        { status: 403 }
      );
    }
    if (isAdminOnlyUsersRoute && !isVerifiedAdmin) {
      return NextResponse.json(
        { success: false, message: 'Forbidden: only administrators can manage user permissions.' },
        { status: 403 }
      );
    }
    return response;
  }

  // 2. Protect all /admin/* pages (except /admin/login and /admin/reset-password)
  if (isAdminPage) {
    if (PUBLIC_ADMIN_PATHS.includes(pathname)) {
      if (pathname === '/admin/login' && isVerifiedAdmin) {
        return NextResponse.redirect(new URL('/admin', req.url));
      }
      return response;
    }

    if (!user) {
      const loginUrl = new URL('/admin/login', req.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (!isVerifiedAdmin || (isOwnerOnlyRoute && !isOwner)) {
      return NextResponse.redirect(new URL('/access-denied', req.url));
    }
  }

  // 3. Protect /instructor/* and /api/instructor/* routes
  if (isInstructorApi) {
    if (!user) {
      return NextResponse.json({ success: false, message: 'Authentication required.' }, { status: 401 });
    }
    if (!isVerifiedAdmin && !isActiveInstructor) {
      return NextResponse.json({ success: false, message: 'Forbidden: instructor access required.' }, { status: 403 });
    }
    return response;
  }

  if (isInstructorPage) {
    if (!user) {
      return NextResponse.redirect(new URL('/login', req.url));
    }
    if (!isVerifiedAdmin && !isActiveInstructor) {
      return NextResponse.redirect(new URL('/access-denied', req.url));
    }
  }

  // 4. Protect /account and /portal pages for logged-in users
  if ((isAccountPage || isPortalPage) && !user) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
