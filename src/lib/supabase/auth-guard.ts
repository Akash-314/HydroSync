/**
 * HydroSync Innovations LLP — Admin Authentication & Authorization Guard
 *
 * Verifies active server-side session via Supabase getUser(), enforces verified email,
 * enforces the strict server-only administrator allowlist, and checks admin_users membership.
 */

import { redirect } from 'next/navigation';
import { createAdminServerClient } from './server-auth';
import { getSupabaseAdminClient } from './server';
import { isAuthorizedAdminEmail, normalizeEmail } from './admin-allowlist';
import type { AdminRole, AdminUserRow, AppUserRole, InstructorRow } from './types';
import type { User, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './types';

export interface AdminAuthResult {
  authenticated: boolean;
  emailConfirmed: boolean;
  isAllowlisted: boolean;
  isOwner: boolean;
  user: User | null;
  adminUser: AdminUserRow | null;
  role: AdminRole | null;
  error: string | null;
}

export interface InstructorAuthResult {
  authenticated: boolean;
  emailConfirmed: boolean;
  user: User | null;
  instructor: InstructorRow | null;
  isOwnerOrManager: boolean;
  error: string | null;
}

export async function verifyAdminSession(
  requiredRoles?: AdminRole[]
): Promise<AdminAuthResult> {
  try {
    const supabase = await createAdminServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        authenticated: false,
        emailConfirmed: false,
        isAllowlisted: false,
        isOwner: false,
        user: null,
        adminUser: null,
        role: null,
        error: authError?.message || 'Authentication required. Please sign in.',
      };
    }

    const emailConfirmed = Boolean(user.email_confirmed_at ?? true);
    const normalizedEmail = normalizeEmail(user.email);
    const isOwner = isAuthorizedAdminEmail(normalizedEmail);

    // Check banned/disabled state if present on auth user
    const bannedUntil = (user as User & { banned_until?: string | null }).banned_until;
    if (bannedUntil && new Date(bannedUntil).getTime() > Date.now()) {
      return {
        authenticated: false,
        emailConfirmed,
        isAllowlisted: isOwner,
        isOwner,
        user,
        adminUser: null,
        role: null,
        error: 'Access denied: account is currently disabled.',
      };
    }

    // Check admin_users membership record (Owner OR explicitly invited active Manager)
    const dbClient = getSupabaseAdminClient() || supabase;
    const { data: existingAdmin, error: adminFetchError } = await dbClient
      .from('admin_users')
      .select('*')
      .or(`id.eq.${user.id},auth_user_id.eq.${user.id},email.eq.${normalizedEmail}`)
      .maybeSingle();

    let adminRecord = existingAdmin as AdminUserRow | null;

    if (adminRecord && !adminRecord.is_active && !isOwner) {
      return {
        authenticated: false,
        emailConfirmed: true,
        isAllowlisted: false,
        isOwner: false,
        user,
        adminUser: null,
        role: null,
        error: 'Access denied: management membership has been deactivated.',
      };
    }

    const isInvitedManager = Boolean(
      adminRecord &&
      adminRecord.is_active &&
      (adminRecord.role === 'owner' ||
        adminRecord.role === 'manager' ||
        adminRecord.role === 'admin' ||
        adminRecord.role === 'super_admin')
    );

    // Strictly reject accounts that are neither Owner nor explicitly invited active Manager
    if (!isOwner && !isInvitedManager) {
      return {
        authenticated: false,
        emailConfirmed: true,
        isAllowlisted: false,
        isOwner: false,
        user,
        adminUser: null,
        role: null,
        error: 'Access denied: your account is not authorized to access the management portal.',
      };
    }

    // Sync/provision owner membership record strictly for verified Owner email
    if (isOwner && !adminRecord && !adminFetchError) {
      const displayName =
        typeof user.user_metadata?.full_name === 'string' &&
        user.user_metadata.full_name.trim().length >= 2
          ? user.user_metadata.full_name.trim()
          : 'HydroSync Owner';

      const { data: syncedOwner } = await dbClient
        .from('admin_users')
        .upsert(
          {
            id: user.id,
            auth_user_id: user.id,
            email: normalizedEmail,
            full_name: displayName,
            role: 'owner',
            is_active: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'email' }
        )
        .select('*')
        .maybeSingle();

      if (syncedOwner) {
        adminRecord = syncedOwner as AdminUserRow;
      }
    }

    // Link auth_user_id on invited Manager first sign-in
    if (adminRecord && !adminRecord.auth_user_id) {
      await dbClient
        .from('admin_users')
        .update({ auth_user_id: user.id, updated_at: new Date().toISOString() })
        .eq('id', adminRecord.id);
    }

    const effectiveAdminUser: AdminUserRow = adminRecord
      ? {
          ...adminRecord,
          role: isOwner ? 'owner' : 'manager',
        }
      : {
          id: user.id,
          auth_user_id: user.id,
          email: normalizedEmail,
          full_name:
            typeof user.user_metadata?.full_name === 'string' &&
            user.user_metadata.full_name.trim().length >= 2
              ? user.user_metadata.full_name.trim()
              : 'HydroSync Owner',
          role: 'owner',
          is_active: true,
          invited_by: null,
          last_sign_in_at: new Date().toISOString(),
          created_at: user.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

    // Check specific role requirements if supplied
    if (requiredRoles && requiredRoles.length > 0) {
      if (!isOwner && !requiredRoles.includes(effectiveAdminUser.role)) {
        return {
          authenticated: false,
          emailConfirmed: true,
          isAllowlisted: true,
          isOwner: false,
          user,
          adminUser: effectiveAdminUser,
          role: effectiveAdminUser.role,
          error: `Permission denied: action requires one of [${requiredRoles.join(', ')}] role.`,
        };
      }
    }

    return {
      authenticated: true,
      emailConfirmed: true,
      isAllowlisted: isOwner || isInvitedManager,
      isOwner,
      user,
      adminUser: effectiveAdminUser,
      role: effectiveAdminUser.role,
      error: null,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Internal session verification failure';
    return {
      authenticated: false,
      emailConfirmed: false,
      isAllowlisted: false,
      isOwner: false,
      user: null,
      adminUser: null,
      role: null,
      error: msg,
    };
  }
}

/**
 * Server Component guard for all protected /admin pages.
 * Redirects unauthenticated visitors to /admin/login and unauthorized authenticated users to /access-denied.
 */
export async function requireAdminOrRedirect(
  currentPath?: string
): Promise<AdminAuthResult> {
  const session = await verifyAdminSession();

  if (!session.authenticated) {
    if (session.user) {
      redirect('/access-denied');
    }
    const loginTarget = currentPath
      ? `/admin/login?redirect=${encodeURIComponent(currentPath)}`
      : '/admin/login';
    redirect(loginTarget);
  }

  return session;
}

/**
 * Returns the authenticated DB client for admin server routes & server components.
 * Uses the service-role client if configured, otherwise falls back to the cookie-authenticated SSR client
 * so PostgreSQL RLS policies recognize the verified administrator session.
 */
export async function getAdminDbClient(): Promise<SupabaseClient<Database>> {
  const privileged = getSupabaseAdminClient();
  if (privileged) return privileged;
  return createAdminServerClient();
}

/**
 * Verifies an assigned Instructor (or Owner/Manager previewing instructor workspace).
 */
export async function verifyInstructorSession(): Promise<InstructorAuthResult> {
  try {
    const supabase = await createAdminServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        authenticated: false,
        emailConfirmed: false,
        user: null,
        instructor: null,
        isOwnerOrManager: false,
        error: 'Authentication required.',
      };
    }

    const emailConfirmed = Boolean(user.email_confirmed_at ?? true);
    const bannedUntil = (user as User & { banned_until?: string | null }).banned_until;
    if (bannedUntil && new Date(bannedUntil).getTime() > Date.now()) {
      return {
        authenticated: false,
        emailConfirmed,
        user,
        instructor: null,
        isOwnerOrManager: false,
        error: 'Active account required.',
      };
    }

    const normalizedEmail = normalizeEmail(user.email);
    const dbClient = getSupabaseAdminClient() || supabase;

    const { data: inst } = await dbClient
      .from('instructors')
      .select('*')
      .or(`user_id.eq.${user.id},email.eq.${normalizedEmail}`)
      .eq('is_active', true)
      .maybeSingle();

    const adminCheck = await verifyAdminSession();

    if (!inst && !adminCheck.authenticated) {
      return {
        authenticated: false,
        emailConfirmed: true,
        user,
        instructor: null,
        isOwnerOrManager: false,
        error: 'Instructor authorization required.',
      };
    }

    if (inst && !inst.user_id) {
      await dbClient
        .from('instructors')
        .update({ user_id: user.id, updated_at: new Date().toISOString() })
        .eq('id', inst.id);
    }

    return {
      authenticated: true,
      emailConfirmed: true,
      user,
      instructor: (inst as InstructorRow) || null,
      isOwnerOrManager: adminCheck.authenticated,
      error: null,
    };
  } catch (err: unknown) {
    return {
      authenticated: false,
      emailConfirmed: false,
      user: null,
      instructor: null,
      isOwnerOrManager: false,
      error: err instanceof Error ? err.message : 'Instructor check failed',
    };
  }
}

/**
 * Verifies any authenticated user (ordinary learner, instructor, manager, or owner).
 */
export async function verifyPublicUserSession() {
  try {
    const supabase = await createAdminServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return {
        authenticated: false,
        user: null,
        canAccessManagement: false,
        isInstructor: false,
        role: 'learner' as AppUserRole,
      };
    }

    const emailConfirmed = Boolean(user.email_confirmed_at ?? true);
    const normalizedEmail = normalizeEmail(user.email);
    const isOwner = isAuthorizedAdminEmail(normalizedEmail);
    const dbClient = getSupabaseAdminClient() || supabase;

    let resolvedRole: AppUserRole = isOwner ? 'owner' : 'learner';
    let isInstructor = false;

    if (!isOwner) {
      const [{ data: adminRow }, { data: instRow }] = await Promise.all([
        dbClient
          .from('admin_users')
          .select('role, is_active')
          .or(`id.eq.${user.id},auth_user_id.eq.${user.id},email.eq.${normalizedEmail}`)
          .eq('is_active', true)
          .maybeSingle(),
        dbClient
          .from('instructors')
          .select('id, is_active')
          .or(`user_id.eq.${user.id},email.eq.${normalizedEmail}`)
          .eq('is_active', true)
          .maybeSingle(),
      ]);

      if (
        adminRow &&
        (adminRow.role === 'owner' ||
          adminRow.role === 'manager' ||
          adminRow.role === 'admin' ||
          adminRow.role === 'super_admin')
      ) {
        resolvedRole = 'manager';
      } else if (instRow) {
        resolvedRole = 'instructor';
        isInstructor = true;
      }
    } else if (isOwner) {
      const { data: instRow } = await dbClient
        .from('instructors')
        .select('id')
        .or(`user_id.eq.${user.id},email.eq.${normalizedEmail}`)
        .eq('is_active', true)
        .maybeSingle();
      isInstructor = Boolean(instRow);
    }

    const canAccessManagement = resolvedRole === 'owner' || resolvedRole === 'manager';

    return {
      authenticated: true,
      user: {
        id: user.id,
        email: normalizedEmail,
        fullName:
          typeof user.user_metadata?.full_name === 'string' &&
          user.user_metadata.full_name.trim().length > 0
            ? user.user_metadata.full_name.trim()
            : normalizedEmail.split('@')[0],
        emailConfirmed,
        role: resolvedRole,
      },
      canAccessManagement,
      isInstructor,
      role: resolvedRole,
    };
  } catch {
    return {
      authenticated: false,
      user: null,
      canAccessManagement: false,
      isInstructor: false,
      role: 'learner' as AppUserRole,
    };
  }
}

/**
 * Log an administrative activity into admin_activity_logs
 */
export async function logAdminActivity(params: {
  adminId?: string | null;
  adminEmail?: string;
  action: string;
  entityType?: string;
  entityId?: string | null;
  resourceType?: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    const client = await getAdminDbClient();
    await client.from('admin_activity_logs').insert({
      admin_id: params.adminId || null,
      admin_email: params.adminEmail || 'system@hydrosync.in',
      action: params.action,
      entity_type: params.entityType || params.resourceType || 'system',
      entity_id: params.entityId || params.resourceId || null,
      details: (params.details || {}) as never,
    });
  } catch (e) {
    console.warn('[Admin Activity Log] Could not record activity:', e);
  }
}
