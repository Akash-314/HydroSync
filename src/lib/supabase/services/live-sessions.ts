/**
 * HydroSync Innovations LLP — Live Session Timezone, Zoom Validation,
 * Credential Redaction & Notification Deduplication Helpers
 */

import type { LiveSessionCategory, LiveSessionRow } from '../types';

export const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Singapore',
  'Asia/Dubai',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
] as const;

export function isValidTimeZone(tz: string): boolean {
  if (!tz || !tz.trim()) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

/**
 * Convert a calendar date (YYYY-MM-DD) + wall-clock time (HH:mm) in a target IANA timezone
 * into an exact UTC ISO string, independent of the host server's OS timezone.
 */
export function zonedDateTimeToUtcIso(
  dateStr: string,
  timeStr: string,
  timeZone: string
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return null;
  }
  if (!isValidTimeZone(timeZone)) return null;

  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  if (hh > 23 || mm > 59 || m < 1 || m > 12 || d < 1 || d > 31) return null;

  const utcGuess = Date.UTC(y, m - 1, d, hh, mm, 0);

  const getPartsInZone = (ms: number) => {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
    const hourNum = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
    return Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      hourNum,
      Number(parts.minute),
      Number(parts.second)
    );
  };

  // Two-pass fixed-point offset adjustment handles DST transitions cleanly
  const firstObserved = getPartsInZone(utcGuess);
  const offset1 = firstObserved - utcGuess;
  let adjusted = utcGuess - offset1;
  const secondObserved = getPartsInZone(adjusted);
  const offset2 = secondObserved - adjusted;
  adjusted = utcGuess - offset2;

  return new Date(adjusted).toISOString();
}

/**
 * Extract date (YYYY-MM-DD) & wall-clock time (HH:mm) in a given timezone from a UTC ISO string.
 */
export function utcIsoToZonedParts(
  iso: string | null | undefined,
  timeZone: string
): { date: string; time: string } {
  if (!iso) return { date: '', time: '' };
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return { date: '', time: '' };
  const tz = isValidTimeZone(timeZone) ? timeZone : 'Asia/Kolkata';

  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(dt).map((p) => [p.type, p.value]));
  const hourStr = parts.hour === '24' ? '00' : parts.hour;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${hourStr}:${parts.minute}`,
  };
}

/**
 * Format a session schedule reliably in its configured timezone (never browser-dependent confusion).
 */
export function formatSessionScheduleInZone(
  startsAt: string | null | undefined,
  endsAt: string | null | undefined,
  timeZone: string = 'Asia/Kolkata'
): { dateLabel: string; timeLabel: string; zoneLabel: string } | null {
  if (!startsAt) return null;
  const startDt = new Date(startsAt);
  if (Number.isNaN(startDt.getTime())) return null;
  const tz = isValidTimeZone(timeZone) ? timeZone : 'Asia/Kolkata';

  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(startDt);

  const timeFmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const startTime = timeFmt.format(startDt);
  const endDt = endsAt ? new Date(endsAt) : null;
  const endTime = endDt && !Number.isNaN(endDt.getTime()) ? timeFmt.format(endDt) : null;

  return {
    dateLabel,
    timeLabel: endTime ? `${startTime} – ${endTime}` : startTime,
    zoneLabel: tz,
  };
}

/**
 * Validate a Zoom meeting URL before enabling Join.
 * Allows https:// URLs hosted on zoom.us / zoom.com (including regional subdomains like us06web.zoom.us).
 */
export function validateZoomMeetingUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) {
    return 'A valid Zoom meeting URL (https://...) is required.';
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return 'Zoom meeting URL is not a valid URL.';
  }
  if (parsed.protocol !== 'https:') {
    return 'Zoom meeting URL must use https://.';
  }
  const host = parsed.hostname.toLowerCase();
  const isZoomHost =
    host === 'zoom.us' ||
    host.endsWith('.zoom.us') ||
    host === 'zoom.com' ||
    host.endsWith('.zoom.com');
  if (!isZoomHost) {
    return 'Meeting URL must be an official Zoom link (zoom.us or zoom.com).';
  }
  return null;
}

export function getSessionTypeLabel(
  category?: LiveSessionCategory | null,
  kind?: LiveSessionRow['session_kind'] | null
): string {
  if (category === 'school_special_event') return 'School Special Event';
  if (category === 'college_special_event') return 'College Special Event';
  if (category === 'regular_training_class') return 'Regular Training Class';
  if (kind === 'special_live_event') return 'Institutional Special Event';
  return 'Regular Training Class';
}

/**
 * Compute deterministic digest over schedule/status/target fields (excluding Zoom secrets)
 * to suppress duplicate notifications on repeated saves without meaningful changes.
 */
export function computeSessionNotificationDigest(s: {
  title: string;
  session_category?: string | null;
  training_program_id?: string | null;
  training_batch_id?: string | null;
  course_id?: string | null;
  course_batch_id?: string | null;
  institutional_program_id?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  timezone?: string | null;
  session_status?: string | null;
  status?: string | null;
}): string {
  return JSON.stringify({
    t: s.title.trim(),
    c: s.session_category || 'regular_training_class',
    tp: s.training_program_id || null,
    tb: s.training_batch_id || null,
    cid: s.course_id || null,
    cbid: s.course_batch_id || null,
    ip: s.institutional_program_id || null,
    sa: s.starts_at || null,
    ea: s.ends_at || null,
    tz: s.timezone || 'Asia/Kolkata',
    ss: s.session_status || 'scheduled',
    st: s.status || 'draft',
  });
}

/**
 * Strip Zoom meeting credentials & private instructions unless caller is authorized to join.
 */
export function sanitizeLiveSessionForViewer<T extends Partial<LiveSessionRow>>(
  session: T,
  isAuthorizedParticipantOrStaff: boolean
): T {
  if (isAuthorizedParticipantOrStaff) {
    return session;
  }
  return {
    ...session,
    meeting_url: null,
    meeting_password: null,
    additional_instructions: null,
  };
}
