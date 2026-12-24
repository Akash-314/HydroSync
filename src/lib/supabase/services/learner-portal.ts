/**
 * HydroSync Innovations LLP — Authenticated Learner Portal Server Service
 *
 * Strictly resolves enrollments, authorized live sessions (with Zoom details
 * only for active enrolled scopes), internship recorded lectures (only for
 * active internship enrollments), and user-scoped persistent notifications.
 */

import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { verifyPublicUserSession } from '@/lib/supabase/auth-guard';
import { deriveNotificationType } from '@/lib/supabase/services/notifications';
import type { EnrichedLiveSession } from '@/components/shared/live-session-card';
import type { NotificationItem } from '@/components/shared/notification-bell';
import type {
  AppUserRole,
  EnrollmentRow,
  EnrollmentStatusHistoryRow,
  RecordedLectureRow,
} from '@/lib/supabase/types';

export interface EnrichedLearnerEnrollment extends EnrollmentRow {
  program: {
    id: string;
    title: string;
    slug: string;
    category?: string | null;
    domain?: string | null;
    duration?: string | null;
    mode?: string | null;
    program_type?: string | null;
  } | null;
  batch: {
    id: string;
    batch_name: string;
    start_date?: string | null;
    end_date?: string | null;
    schedule_text?: string | null;
  } | null;
  source?: 'unified' | 'internship_enrollment' | 'training_enrollment';
}

export interface EnrichedRecordedLecture extends RecordedLectureRow {
  program_title?: string | null;
  batch_name?: string | null;
}

export interface LearnerPortalSnapshot {
  authenticated: boolean;
  user: {
    id: string;
    email: string;
    fullName: string;
    emailConfirmed: boolean;
    role: AppUserRole;
    canAccessManagement: boolean;
    isInstructor: boolean;
  } | null;
  enrollments: EnrichedLearnerEnrollment[];
  history: EnrollmentStatusHistoryRow[];
  liveSessions: EnrichedLiveSession[];
  recordedLectures: EnrichedRecordedLecture[];
  notifications: NotificationItem[];
  unreadNotifications: number;
}

export async function getAuthorizedLearnerLiveSessions(
  supabase: Awaited<ReturnType<typeof createAdminServerClient>>,
  userId: string
): Promise<EnrichedLiveSession[]> {
  const [{ data: activeEnr }, { data: activeTrainingEnr }] = await Promise.all([
    supabase
      .from('enrollments')
      .select('program_type, course_id, course_batch_id, institutional_program_id')
      .eq('user_id', userId)
      .eq('status', 'active'),
    supabase
      .from('training_enrollments')
      .select('program_id, batch_id')
      .eq('user_id', userId)
      .eq('status', 'active'),
  ]);

  const instIds = new Set(
    (activeEnr || []).map((e) => e.institutional_program_id).filter(Boolean) as string[]
  );
  const courseMemberships = (activeEnr || [])
    .filter((e) => e.program_type === 'course' && e.course_id)
    .map((e) => ({ course_id: e.course_id as string, course_batch_id: e.course_batch_id }));
  const tpMemberships = (activeTrainingEnr || []).map((e) => ({
    program_id: e.program_id,
    batch_id: e.batch_id,
  }));

  if (instIds.size === 0 && courseMemberships.length === 0 && tpMemberships.length === 0) {
    return [];
  }

  const { data: publishedSessions, error } = await supabase
    .from('live_sessions')
    .select('*')
    .eq('status', 'published')
    .eq('is_published', true)
    .neq('session_kind', 'internship_live')
    .order('starts_at', { ascending: true, nullsFirst: false });

  if (error || !publishedSessions) return [];

  const authorized = publishedSessions.filter((s) => {
    if (s.institutional_program_id && instIds.has(s.institutional_program_id)) return true;
    if (s.course_id) {
      const match = courseMemberships.some(
        (m) => m.course_id === s.course_id && (!s.course_batch_id || m.course_batch_id === s.course_batch_id)
      );
      if (match) return true;
    }
    if (s.training_program_id) {
      const match = tpMemberships.some(
        (m) => m.program_id === s.training_program_id && (!s.training_batch_id || m.batch_id === s.training_batch_id)
      );
      if (match) return true;
    }
    return false;
  });

  if (authorized.length === 0) return [];

  const courseIds = Array.from(new Set(authorized.map((s) => s.course_id).filter(Boolean) as string[]));
  const instProgIds = Array.from(
    new Set(authorized.map((s) => s.institutional_program_id).filter(Boolean) as string[])
  );
  const tpIds = Array.from(new Set(authorized.map((s) => s.training_program_id).filter(Boolean) as string[]));
  const instStaffIds = Array.from(new Set(authorized.map((s) => s.instructor_id).filter(Boolean) as string[]));

  const [coursesRes, instProgsRes, tpRes, instructorsRes] = await Promise.all([
    courseIds.length > 0 ? supabase.from('courses').select('id, title').in('id', courseIds) : Promise.resolve({ data: [] }),
    instProgIds.length > 0
      ? supabase.from('institutional_programs').select('id, title').in('id', instProgIds)
      : Promise.resolve({ data: [] }),
    tpIds.length > 0 ? supabase.from('training_programs').select('id, title').in('id', tpIds) : Promise.resolve({ data: [] }),
    instStaffIds.length > 0
      ? supabase.from('instructors').select('id, full_name').in('id', instStaffIds)
      : Promise.resolve({ data: [] }),
  ]);

  const courseNameMap = new Map(((coursesRes.data || []) as { id: string; title: string }[]).map((c) => [c.id, c.title]));
  const instProgMap = new Map(((instProgsRes.data || []) as { id: string; title: string }[]).map((p) => [p.id, p.title]));
  const tpNameMap = new Map(((tpRes.data || []) as { id: string; title: string }[]).map((t) => [t.id, t.title]));
  const instructorMap = new Map(
    ((instructorsRes.data || []) as { id: string; full_name: string }[]).map((i) => [i.id, i.full_name])
  );

  return authorized.map((s) => ({
    ...s,
    program_title:
      (s.course_id && courseNameMap.get(s.course_id)) ||
      (s.institutional_program_id && instProgMap.get(s.institutional_program_id)) ||
      (s.training_program_id && tpNameMap.get(s.training_program_id)) ||
      null,
    instructor_name: s.instructor_id ? instructorMap.get(s.instructor_id) || null : null,
  }));
}

export async function getLearnerPortalData(): Promise<LearnerPortalSnapshot> {
  const session = await verifyPublicUserSession();
  if (!session.authenticated || !session.user) {
    return {
      authenticated: false,
      user: null,
      enrollments: [],
      history: [],
      liveSessions: [],
      recordedLectures: [],
      notifications: [],
      unreadNotifications: 0,
    };
  }

  const supabase = await createAdminServerClient();
  const userId = session.user.id;

  // Fetch enrollments, live sessions, internship enrollments, and notifications concurrently
  const [
    { data: enrollmentsData },
    { data: intEnrollmentsData },
    { data: historyData },
    liveSessions,
    notifRes,
  ] = await Promise.all([
    supabase.from('enrollments').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase
      .from('internship_enrollments')
      .select('*, internship_programs(*), internship_batches(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('enrollment_status_history')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(25),
    getAuthorizedLearnerLiveSessions(supabase, userId),
    supabase
      .from('notification_recipients')
      .select(
        'id, is_read, read_at, created_at, notifications(id, notification_type, session_id, title, message, category, target_scope, target_id, action_url, created_at)'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(60),
  ]);

  const rawEnrollments = (enrollmentsData || []) as EnrollmentRow[];
  const courseIds = Array.from(new Set(rawEnrollments.map((e) => e.course_id).filter(Boolean))) as string[];
  const courseBatchIds = Array.from(new Set(rawEnrollments.map((e) => e.course_batch_id).filter(Boolean))) as string[];
  const intIds = Array.from(new Set(rawEnrollments.map((e) => e.internship_program_id).filter(Boolean))) as string[];
  const intBatchIds = Array.from(new Set(rawEnrollments.map((e) => e.internship_batch_id).filter(Boolean))) as string[];
  const instIds = Array.from(
    new Set(rawEnrollments.map((e) => e.institutional_program_id).filter(Boolean))
  ) as string[];

  const [coursesRes, cBatchesRes, intRes, iBatchesRes, instRes] = await Promise.all([
    courseIds.length > 0 ? supabase.from('courses').select('id, title, slug, category, duration, mode').in('id', courseIds) : Promise.resolve({ data: [] }),
    courseBatchIds.length > 0 ? supabase.from('course_batches').select('id, batch_name, start_date, end_date, schedule_text').in('id', courseBatchIds) : Promise.resolve({ data: [] }),
    intIds.length > 0 ? supabase.from('internship_programs').select('id, title, slug, domain, duration, mode').in('id', intIds) : Promise.resolve({ data: [] }),
    intBatchIds.length > 0 ? supabase.from('internship_batches').select('id, batch_name, start_date, end_date, schedule_text').in('id', intBatchIds) : Promise.resolve({ data: [] }),
    instIds.length > 0 ? supabase.from('institutional_programs').select('id, title, slug, program_type').in('id', instIds) : Promise.resolve({ data: [] }),
  ]);

  const coursesMap = new Map(((coursesRes.data || []) as any[]).map((c) => [c.id, c]));
  const cBatchMap = new Map(((cBatchesRes.data || []) as any[]).map((b) => [b.id, b]));
  const intMap = new Map(((intRes.data || []) as any[]).map((i) => [i.id, i]));
  const iBatchMap = new Map(((iBatchesRes.data || []) as any[]).map((b) => [b.id, b]));
  const instMap = new Map(((instRes.data || []) as any[]).map((p) => [p.id, p]));

  const enrichedEnrollments: EnrichedLearnerEnrollment[] = rawEnrollments.map((e) => ({
    ...e,
    program:
      (e.course_id && coursesMap.get(e.course_id)) ||
      (e.internship_program_id && intMap.get(e.internship_program_id)) ||
      (e.institutional_program_id && instMap.get(e.institutional_program_id)) ||
      null,
    batch:
      (e.course_batch_id && cBatchMap.get(e.course_batch_id)) ||
      (e.internship_batch_id && iBatchMap.get(e.internship_batch_id)) ||
      null,
    source: 'unified',
  }));

  // Merge any active/non-duplicated internship_enrollments rows cleanly
  const seenIntProgramKeys = new Set(
    enrichedEnrollments
      .filter((e) => e.program_type === 'internship' && e.internship_program_id)
      .map((e) => `${e.internship_program_id}:${e.internship_batch_id || ''}`)
  );

  for (const ie of (intEnrollmentsData || []) as any[]) {
    const key = `${ie.program_id}:${ie.batch_id || ''}`;
    if (seenIntProgramKeys.has(key)) continue;
    seenIntProgramKeys.add(key);
    enrichedEnrollments.push({
      id: ie.id,
      user_id: ie.user_id,
      user_email: ie.user_email || session.user.email || '',
      program_type: 'internship',
      course_id: null,
      course_batch_id: null,
      internship_program_id: ie.program_id,
      internship_batch_id: ie.batch_id || null,
      institutional_program_id: null,
      source_application_type: 'internship_application',
      source_application_id: ie.application_id || null,
      status: ie.status,
      enrolled_at: ie.enrolled_at,
      completed_at: ie.completed_at,
      withdrawn_at: ie.withdrawn_at,
      notes: ie.notes,
      approved_by: ie.approved_by,
      approved_by_email: ie.approved_by_email || null,
      created_at: ie.created_at,
      updated_at: ie.updated_at,
      program: ie.internship_programs
        ? {
            id: ie.internship_programs.id,
            title: ie.internship_programs.title,
            slug: ie.internship_programs.slug,
            domain: ie.internship_programs.domain,
            duration: ie.internship_programs.duration,
            mode: ie.internship_programs.mode,
          }
        : null,
      batch: ie.internship_batches
        ? {
            id: ie.internship_batches.id,
            batch_name: ie.internship_batches.batch_name,
            start_date: ie.internship_batches.start_date,
            end_date: ie.internship_batches.end_date,
            schedule_text: ie.internship_batches.schedule_text,
          }
        : null,
      source: 'internship_enrollment',
    });
  }

  // Strictly resolve Recorded Lectures ONLY for ACTIVE internship enrollments
  const activeInternships = enrichedEnrollments.filter(
    (e) => e.program_type === 'internship' && e.status === 'active' && e.internship_program_id
  );
  let recordedLectures: EnrichedRecordedLecture[] = [];

  if (activeInternships.length > 0) {
    const activeIntIds = Array.from(
      new Set(activeInternships.map((e) => e.internship_program_id).filter(Boolean) as string[])
    );
    const { data: lecturesData } = await supabase
      .from('recorded_lectures')
      .select('*, internship_programs(id, title), internship_batches(id, batch_name)')
      .in('internship_program_id', activeIntIds)
      .eq('is_published', true)
      .eq('status', 'published')
      .order('module_number', { ascending: true })
      .order('display_order', { ascending: true });

    recordedLectures = ((lecturesData || []) as any[])
      .filter((lec) =>
        activeInternships.some(
          (e) =>
            e.internship_program_id === lec.internship_program_id &&
            (!lec.internship_batch_id ||
              !e.internship_batch_id ||
              lec.internship_batch_id === e.internship_batch_id)
        )
      )
      .map((lec) => ({
        ...lec,
        program_title: lec.internship_programs?.title || null,
        batch_name: lec.internship_batches?.batch_name || null,
      }));
  }

  // Notifications (with schema fallback check handled cleanly)
  let rawNotifs = notifRes.data as any[] | null;
  if (
    notifRes.error &&
    (notifRes.error.code === '42703' ||
      notifRes.error.message.includes('notification_type') ||
      notifRes.error.message.includes('session_id'))
  ) {
    const fb = await supabase
      .from('notification_recipients')
      .select(
        'id, is_read, read_at, created_at, notifications(id, title, message, category, target_scope, target_id, action_url, created_at)'
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(60);
    rawNotifs = (fb.data as any[]) || [];
  }

  const notifications: NotificationItem[] = (rawNotifs || [])
    .filter((r) => Boolean(r.notifications))
    .map((r) => {
      const n = r.notifications;
      return {
        recipient_id: r.id,
        id: n.id,
        notification_type: deriveNotificationType(n.notification_type, n.category, n.title),
        session_id: n.session_id || null,
        title: n.title,
        message: n.message,
        category: n.category,
        action_url: n.action_url || '/portal/live-classes',
        target_route: n.action_url || '/portal/live-classes',
        is_read: Boolean(r.is_read),
        read_at: r.read_at || null,
        created_at: r.created_at || n.created_at,
      };
    });

  return {
    authenticated: true,
    user: {
      id: session.user.id,
      email: session.user.email || '',
      fullName: session.user.fullName || 'Participant',
      emailConfirmed: session.user.emailConfirmed,
      role: session.role,
      canAccessManagement: session.canAccessManagement,
      isInstructor: session.isInstructor,
    },
    enrollments: enrichedEnrollments,
    history: (historyData || []) as EnrollmentStatusHistoryRow[],
    liveSessions,
    recordedLectures,
    notifications,
    unreadNotifications: notifications.filter((n) => !n.is_read).length,
  };
}
