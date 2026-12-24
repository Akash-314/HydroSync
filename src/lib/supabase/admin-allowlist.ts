/**
 * HydroSync Innovations LLP — Server-Only Administrator Allowlist
 *
 * STRICTLY SERVER-SIDE ONLY.
 * Never import this file in client components or expose its configuration to browser bundles.
 */

const DEFAULT_AUTHORIZED_ADMIN_EMAIL = 'akvines944@gmail.com';

function assertServerSide() {
  if (typeof window !== 'undefined') {
    throw new Error('admin-allowlist must only be executed on the server.');
  }
}

/**
 * Normalize an email address for deterministic comparison.
 */
export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

/**
 * Returns the server-side normalized administrator email allowlist.
 * Defaults strictly to akvines944@gmail.com unless explicitly configured in server env.
 */
export function getAuthorizedAdminEmails(): string[] {
  assertServerSide();
  const configured = process.env.ADMIN_ALLOWLIST_EMAILS || process.env.AUTHORIZED_ADMIN_EMAIL;
  if (!configured || !configured.trim()) {
    return [DEFAULT_AUTHORIZED_ADMIN_EMAIL];
  }

  const parsed = configured
    .split(',')
    .map((e) => normalizeEmail(e))
    .filter((e) => e === DEFAULT_AUTHORIZED_ADMIN_EMAIL);

  return parsed.length > 0 ? parsed : [DEFAULT_AUTHORIZED_ADMIN_EMAIL];
}

/**
 * Strictly checks whether a given email matches the authorized administrator allowlist.
 */
export function isAuthorizedAdminEmail(email?: string | null): boolean {
  assertServerSide();
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return getAuthorizedAdminEmails().includes(normalized);
}
