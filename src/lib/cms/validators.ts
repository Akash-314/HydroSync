/**
 * HydroSync Innovations LLP — CMS Optional-Field Sanitization & Validation Helpers
 *
 * Ensures optional text fields store NULL when empty, numbers store NULL when blank,
 * arrays strip empty strings, and Draft vs Publish validation stays intelligent.
 */

import type { ContentStatus, TeamFieldVisibility } from '@/lib/supabase/types';

export const DEFAULT_TEAM_VISIBILITY: Required<TeamFieldVisibility> = {
  show_avatar: true,
  show_role: true,
  show_department: true,
  show_bio: true,
  show_skills: true,
  show_linkedin: true,
  show_social_links: true,
  show_email: false,
  show_phone: false,
  show_address: false,
  show_joining_date: false,
};

export function sanitizeTeamVisibility(raw: unknown): Required<TeamFieldVisibility> {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    show_avatar: typeof input.show_avatar === 'boolean' ? input.show_avatar : DEFAULT_TEAM_VISIBILITY.show_avatar,
    show_role: typeof input.show_role === 'boolean' ? input.show_role : DEFAULT_TEAM_VISIBILITY.show_role,
    show_department: typeof input.show_department === 'boolean' ? input.show_department : DEFAULT_TEAM_VISIBILITY.show_department,
    show_bio: typeof input.show_bio === 'boolean' ? input.show_bio : DEFAULT_TEAM_VISIBILITY.show_bio,
    show_skills: typeof input.show_skills === 'boolean' ? input.show_skills : DEFAULT_TEAM_VISIBILITY.show_skills,
    show_linkedin: typeof input.show_linkedin === 'boolean' ? input.show_linkedin : DEFAULT_TEAM_VISIBILITY.show_linkedin,
    show_social_links: typeof input.show_social_links === 'boolean' ? input.show_social_links : DEFAULT_TEAM_VISIBILITY.show_social_links,
    show_email: typeof input.show_email === 'boolean' ? input.show_email : false,
    show_phone: typeof input.show_phone === 'boolean' ? input.show_phone : false,
    show_address: typeof input.show_address === 'boolean' ? input.show_address : false,
    show_joining_date: typeof input.show_joining_date === 'boolean' ? input.show_joining_date : false,
  };
}

export function validateGoogleDriveUrl(raw: unknown): string | null {
  const val = optStr(raw);
  if (!val) return null;
  try {
    const u = new URL(val);
    if (u.protocol !== 'https:') {
      return 'Google Drive URL must start with https://';
    }
    const host = u.hostname.toLowerCase();
    if (host !== 'drive.google.com' && host !== 'docs.google.com') {
      return 'Destination URL must be a valid Google Drive link (https://drive.google.com/...).';
    }
    return null;
  } catch {
    return 'Destination URL is not a valid HTTPS Google Drive link.';
  }
}

export function toSlug(input: string): string {
  return (input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export function optStr(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function optNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : null;
}

export function optArr(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
}

export function optDate(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeStatus(raw: unknown, fallbackPublished = false): ContentStatus {
  if (raw === 'draft' || raw === 'published' || raw === 'archived') {
    return raw;
  }
  return fallbackPublished ? 'published' : 'draft';
}

export function validatePublishRequirements(
  entity:
    | 'course'
    | 'internship'
    | 'project'
    | 'service'
    | 'event'
    | 'blog'
    | 'team'
    | 'gallery'
    | 'live_class'
    | 'learning_resource'
    | 'career'
    | 'certification'
    | 'institutional_program'
    | 'testimonial'
    | 'partner'
    | 'faq',
  status: ContentStatus,
  payload: Record<string, unknown>
): string | null {
  // Always require core identity
  if (entity === 'team') {
    if (!optStr(payload.full_name)) return 'Team member full name is required.';
    return null;
  }
  if (entity === 'faq') {
    if (!optStr(payload.question)) return 'FAQ question is required.';
    if (status === 'published' && !optStr(payload.answer)) {
      return 'An answer is required before publishing an FAQ.';
    }
    return null;
  }
  if (entity === 'testimonial') {
    if (!optStr(payload.author_name)) return 'Reviewer name is required.';
    if (status === 'published' && !optStr(payload.quote)) {
      return 'Feedback text is required before publishing a testimonial.';
    }
    return null;
  }
  if (entity === 'partner') {
    if (!optStr(payload.name)) return 'Organization name is required.';
    return null;
  }

  // Title-based entities
  if (!optStr(payload.title)) {
    return 'Title is required.';
  }

  if (entity === 'blog') {
    const derivedSlug = optStr(payload.slug) || toSlug(optStr(payload.title) || '');
    if (!derivedSlug) return 'A valid slug or title is required for blog articles.';
    if (status === 'published' && !optStr(payload.content)) {
      return 'Article content must not be empty when publishing.';
    }
  }

  if (entity === 'event' && status === 'published') {
    if (!optStr(payload.start_date) && !optStr(payload.mode) && payload.is_open !== true) {
      return 'A published event requires a start date, delivery mode, or open registration availability.';
    }
  }

  if (entity === 'gallery') {
    const driveErr = validateGoogleDriveUrl(payload.destination_url);
    if (driveErr) return driveErr;
    if (status === 'published' && !optStr(payload.image_url) && !optStr(payload.video_url) && !optStr(payload.destination_url)) {
      return 'Please attach a thumbnail image or Google Drive URL before publishing a gallery item.';
    }
  }

  return null;
}
