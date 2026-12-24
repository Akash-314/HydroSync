import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import {
  verifyAdminSession,
  verifyInstructorSession,
  getAdminDbClient,
  logAdminActivity,
} from '@/lib/supabase/auth-guard';
import { toSlug, optStr, normalizeStatus } from '@/lib/cms/validators';
import {
  ensureTrainingProgramForCourse,
  ensureTrainingProgramForInstitutional,
  resolveTrainingBatchForCourseBatch,
} from '@/lib/supabase/services/training-sync';
import {
  dispatchScopedParticipantNotification,
  resolveActiveSessionParticipantIds,
} from '@/lib/supabase/services/notifications';
import {
  computeSessionNotificationDigest,
  formatSessionScheduleInZone,
  isValidTimeZone,
  validateZoomMeetingUrl,
  zonedDateTimeToUtcIso,
} from '@/lib/supabase/services/live-sessions';
import type {
  LiveSessionCategory,
  LiveSessionHistoryRow,
  LiveSessionKind,
  LiveSessionRow,
  LiveSessionWorkflowStatus,
} from '@/lib/supabase/types';

async function resolveSchedulerAuth() {
  const adminAuth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'course_manager']);
  if (adminAuth.authenticated && adminAuth.adminUser) {
    return {
      authorized: true,
      isAdmin: true,
      userId: adminAuth.adminUser.id,
      email: adminAuth.adminUser.email,
      instructorId: null as string | null,
      client: await getAdminDbClient(),
    };
  }

  const instAuth = await verifyInstructorSession();
  if (instAuth.authenticated && instAuth.user && instAuth.instructor) {
    return {
      authorized: true,
      isAdmin: false,
      userId: instAuth.user.id,
      email: instAuth.user.email || instAuth.instructor.email || 'instructor@hydrosync.in',
      instructorId: instAuth.instructor.id,
      client: await getAdminDbClient(),
    };
  }

  return {
    authorized: false,
    isAdmin: false,
    userId: '',
    email: '',
    instructorId: null as string | null,
    client: null as Awaited<ReturnType<typeof getAdminDbClient>> | null,
  };
}

async function resolveInstructorPermittedIds(
  client: NonNullable<Awaited<ReturnType<typeof getAdminDbClient>>>,
  instructorId: string
) {
  const [{ data: assignments }, { data: directTrainingBatches }, { data: directCourseBatches }] = await Promise.all([
    client
      .from('instructor_assignments')
      .select('program_type, course_id, institutional_program_id, training_program_id, course_batch_id')
      .eq('instructor_id', instructorId)
      .eq('is_active', true),
    client
      .from('training_batches')
      .select('id, program_id, training_programs(legacy_course_id)')
      .eq('instructor_id', instructorId),
    client
      .from('course_batches')
      .select('id, course_id')
      .eq('instructor_id', instructorId)
      .then((r) => (r.error ? { data: [] } : r)),
  ]);

  const courseIds = new Set<string>();
  const institutionalIds = new Set<string>();
  const batchIds = new Set<string>();

  for (const a of (assignments || []) as any[]) {
    if (a.course_id) courseIds.add(a.course_id);
    if (a.institutional_program_id) institutionalIds.add(a.institutional_program_id);
    if (a.course_batch_id) batchIds.add(a.course_batch_id);
  }
  for (const tb of (directTrainingBatches || []) as any[]) {
    batchIds.add(tb.id);
    if (tb.training_programs?.legacy_course_id) courseIds.add(tb.training_programs.legacy_course_id);
  }
  for (const cb of (directCourseBatches || []) as any[]) {
    batchIds.add(cb.id);
    if (cb.course_id) courseIds.add(cb.course_id);
  }

  return {
    courseIds: Array.from(courseIds),
    institutionalIds: Array.from(institutionalIds),
    batchIds: Array.from(batchIds),
  };
}

function resolveSessionDates(body: Record<string, any>) {
  const timezone = optStr(body.timezone) || 'Asia/Kolkata';
  if (!isValidTimeZone(timezone)) {
    return { error: `Invalid timezone "${timezone}". Use an IANA timezone such as Asia/Kolkata.` };
  }

  let startsAt: string | null = null;
  let endsAt: string | null = null;

  if (body.scheduled_date && body.start_time) {
    startsAt = zonedDateTimeToUtcIso(String(body.scheduled_date), String(body.start_time), timezone);
    if (!startsAt) {
      return { error: 'Invalid scheduled date or start time format.' };
    }
    if (body.end_time) {
      endsAt = zonedDateTimeToUtcIso(String(body.scheduled_date), String(body.end_time), timezone);
      if (!endsAt) {
        return { error: 'Invalid end time format.' };
      }
    }
  } else {
    if (body.starts_at) {
      const dt = new Date(String(body.starts_at));
      if (Number.isNaN(dt.getTime())) return { error: 'Invalid start timestamp.' };
      startsAt = dt.toISOString();
    }
    if (body.ends_at) {
      const dt = new Date(String(body.ends_at));
      if (Number.isNaN(dt.getTime())) return { error: 'Invalid end timestamp.' };
      endsAt = dt.toISOString();
    }
  }

  if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    return { error: 'End time must be after start time.' };
  }

  return { startsAt, endsAt, timezone };
}

function mapCategoryAndKind(rawCategory?: string | null, rawKind?: string | null): {
  session_category: LiveSessionCategory;
  session_kind: LiveSessionKind;
} {
  if (rawCategory === 'school_special_event') {
    return { session_category: 'school_special_event', session_kind: 'special_live_event' };
  }
  if (rawCategory === 'college_special_event') {
    return { session_category: 'college_special_event', session_kind: 'special_live_event' };
  }
  if (rawKind === 'special_live_event') {
    return { session_category: 'college_special_event', session_kind: 'special_live_event' };
  }
  return { session_category: 'regular_training_class', session_kind: 'course_live' };
}

async function logSessionHistory(
  client: NonNullable<Awaited<ReturnType<typeof getAdminDbClient>>>,
  entry: Partial<LiveSessionHistoryRow> & { session_id: string; action: LiveSessionHistoryRow['action'] }
) {
  try {
    await client.from('live_session_history').insert(entry);
  } catch {
    // non-fatal if migration not yet executed
  }
}

export async function GET(req: NextRequest) {
  const actor = await resolveSchedulerAuth();
  if (!actor.authorized || !actor.client) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const historyFor = searchParams.get('historyFor');
  const includeMeta = searchParams.get('meta') === '1';
  const kind = searchParams.get('kind');
  const institutionalProgramId = searchParams.get('institutionalProgramId');
  const courseId = searchParams.get('courseId');

  // 1. Audit History endpoint for a single session
  if (historyFor) {
    const { data: history, error } = await actor.client
      .from('live_session_history')
      .select('*')
      .eq('session_id', historyFor)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: true, history: [] });
    }
    return NextResponse.json({ success: true, history: history || [] });
  }

  // 2. Fetch permitted programs/batches/instructors + sessions
  let permitted = { courseIds: [] as string[], institutionalIds: [] as string[], batchIds: [] as string[] };
  if (!actor.isAdmin && actor.instructorId) {
    permitted = await resolveInstructorPermittedIds(actor.client, actor.instructorId);
  }

  let query = actor.client
    .from('live_sessions')
    .select('*')
    .neq('session_kind', 'internship_live')
    .order('starts_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (kind) query = query.eq('session_kind', kind as LiveSessionKind);
  if (institutionalProgramId) query = query.eq('institutional_program_id', institutionalProgramId);
  if (courseId) query = query.eq('course_id', courseId);

  if (!actor.isAdmin && actor.instructorId) {
    const filters: string[] = [`instructor_id.eq.${actor.instructorId}`];
    if (permitted.courseIds.length > 0) filters.push(`course_id.in.(${permitted.courseIds.join(',')})`);
    if (permitted.institutionalIds.length > 0) {
      filters.push(`institutional_program_id.in.(${permitted.institutionalIds.join(',')})`);
    }
    query = query.or(filters.join(','));
  }

  const { data: sessions, error } = await query;
  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  if (!includeMeta) {
    return NextResponse.json({ success: true, sessions: sessions || [] });
  }

  const [coursesRes, batchesRes, instProgsRes, instructorsRes] = await Promise.all([
    actor.isAdmin
      ? actor.client.from('courses').select('id, title, slug, status').order('title', { ascending: true })
      : permitted.courseIds.length > 0
        ? actor.client.from('courses').select('id, title, slug, status').in('id', permitted.courseIds)
        : Promise.resolve({ data: [] }),
    actor.client
      .from('course_batches')
      .select('id, course_id, batch_name, batch_code, start_date, schedule, is_open')
      .order('start_date', { ascending: true }),
    actor.isAdmin
      ? actor.client
          .from('institutional_programs')
          .select('id, title, audience, status')
          .order('title', { ascending: true })
      : permitted.institutionalIds.length > 0
        ? actor.client
            .from('institutional_programs')
            .select('id, title, audience, status')
            .in('id', permitted.institutionalIds)
        : Promise.resolve({ data: [] }),
    actor.client.from('instructors').select('id, full_name, email').eq('is_active', true).order('full_name', { ascending: true }),
  ]);

  return NextResponse.json({
    success: true,
    isAdmin: actor.isAdmin,
    actorInstructorId: actor.instructorId,
    sessions: sessions || [],
    meta: {
      courses: coursesRes.data || [],
      courseBatches: batchesRes.data || [],
      institutionalPrograms: instProgsRes.data || [],
      instructors: instructorsRes.data || [],
    },
  });
}

export async function POST(req: NextRequest) {
  const actor = await resolveSchedulerAuth();
  if (!actor.authorized || !actor.client) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const title = optStr(body?.title);

    // Strictly reject internship recordings / internship_live from Live Class scheduler
    if (body?.session_kind === 'internship_live' || body?.internship_program_id) {
      return NextResponse.json(
        {
          success: false,
          message: 'Internship recorded lectures are managed separately under /admin/internships/lectures.',
        },
        { status: 400 }
      );
    }

    if (!title || title.length < 2) {
      return NextResponse.json({ success: false, message: 'Class title is required (min 2 chars).' }, { status: 400 });
    }

    const { session_category, session_kind } = mapCategoryAndKind(
      optStr(body?.session_category),
      optStr(body?.session_kind)
    );

    const courseId = session_category === 'regular_training_class' ? optStr(body?.course_id) : null;
    const courseBatchId = session_category === 'regular_training_class' ? optStr(body?.course_batch_id) : null;
    const institutionalProgramId =
      session_category !== 'regular_training_class' ? optStr(body?.institutional_program_id) : null;
    let trainingProgramId = optStr(body?.training_program_id);
    let trainingBatchId = optStr(body?.training_batch_id);

    if (session_category === 'regular_training_class' && !courseId && !trainingProgramId) {
      return NextResponse.json(
        { success: false, message: 'Please select a target Training Course program.' },
        { status: 400 }
      );
    }
    if (session_category !== 'regular_training_class' && !institutionalProgramId) {
      return NextResponse.json(
        { success: false, message: 'Please select a target School or College program.' },
        { status: 400 }
      );
    }

    // Instructor authorization check for target program/batch
    if (!actor.isAdmin && actor.instructorId) {
      const permitted = await resolveInstructorPermittedIds(actor.client, actor.instructorId);
      const allowed =
        (courseId && permitted.courseIds.includes(courseId)) ||
        (institutionalProgramId && permitted.institutionalIds.includes(institutionalProgramId)) ||
        (courseBatchId && permitted.batchIds.includes(courseBatchId));
      if (!allowed) {
        return NextResponse.json(
          { success: false, message: 'You are not authorized to schedule sessions for this program.' },
          { status: 403 }
        );
      }
    }

    const dateCheck = resolveSessionDates(body);
    if ('error' in dateCheck) {
      return NextResponse.json({ success: false, message: dateCheck.error }, { status: 400 });
    }

    const status = normalizeStatus(body?.status, true);
    const sessionStatus = ((optStr(body?.session_status) || 'scheduled') as LiveSessionWorkflowStatus);
    const meetingUrl = optStr(body?.meeting_url);

    // Require valid Zoom URL before enabling Join / publishing an active scheduled/live session
    if (
      (status === 'published' && (sessionStatus === 'scheduled' || sessionStatus === 'live')) ||
      meetingUrl
    ) {
      const zoomErr = validateZoomMeetingUrl(meetingUrl);
      if (zoomErr) {
        return NextResponse.json({ success: false, message: zoomErr }, { status: 400 });
      }
    }

    // Resolve synced training_programs + training_batches
    if (courseId && !trainingProgramId) {
      const tp = await ensureTrainingProgramForCourse(actor.client, courseId, actor.userId);
      trainingProgramId = tp?.id || null;
    }
    if (courseBatchId && !trainingBatchId) {
      const tb = await resolveTrainingBatchForCourseBatch(actor.client, courseBatchId, actor.userId);
      trainingBatchId = tb?.id || null;
    }
    if (institutionalProgramId && !trainingProgramId) {
      const tp = await ensureTrainingProgramForInstitutional(
        actor.client,
        institutionalProgramId,
        actor.userId
      );
      trainingProgramId = tp?.id || null;
    }

    const slug = (optStr(body?.slug) || `${toSlug(title)}-${Date.now().toString(36)}`).toLowerCase();
    const meetingPassword = optStr(body?.meeting_password);
    const additionalInstructions = optStr(body?.additional_instructions);
    const description = optStr(body?.description);

    const nextDigest = computeSessionNotificationDigest({
      title,
      session_category,
      training_program_id: trainingProgramId,
      training_batch_id: trainingBatchId,
      course_id: courseId,
      course_batch_id: courseBatchId,
      institutional_program_id: institutionalProgramId,
      starts_at: dateCheck.startsAt,
      ends_at: dateCheck.endsAt,
      timezone: dateCheck.timezone,
      session_status: sessionStatus,
      status,
    });

    const shouldNotifyOnCreate =
      status === 'published' && sessionStatus === 'scheduled' && body?.notify_participants !== false;

    const baseInsert = {
      slug,
      title,
      session_kind,
      description,
      thumbnail_url: optStr(body?.thumbnail_url),
      training_program_id: trainingProgramId,
      training_batch_id: trainingBatchId,
      course_id: courseId,
      course_batch_id: courseBatchId,
      institutional_program_id: institutionalProgramId,
      institution_target: optStr(body?.institution_target),
      instructor_id: optStr(body?.instructor_id) || actor.instructorId,
      starts_at: dateCheck.startsAt,
      ends_at: dateCheck.endsAt,
      timezone: dateCheck.timezone,
      meeting_url: meetingUrl,
      visibility_scope: (body?.visibility_scope || 'enrolled_only') as LiveSessionRow['visibility_scope'],
      session_status: sessionStatus,
      status,
      is_published: status === 'published',
      created_by: actor.userId,
    };

    const extendedInsert = {
      ...baseInsert,
      session_category,
      meeting_password: meetingPassword,
      additional_instructions: additionalInstructions,
      last_notified_hash: shouldNotifyOnCreate ? nextDigest : null,
    };

    let res = await actor.client.from('live_sessions').insert(extendedInsert).select('*').single();
    if (res.error && (meetingPassword || additionalInstructions || session_category)) {
      res = await actor.client.from('live_sessions').insert(baseInsert).select('*').single();
    }

    if (res.error || !res.data) {
      return NextResponse.json(
        { success: false, message: res.error?.message || 'Could not save live session.' },
        { status: 400 }
      );
    }

    const saved = res.data as LiveSessionRow;

    await logSessionHistory(actor.client, {
      session_id: saved.id,
      action: status === 'published' ? 'published' : 'created',
      new_starts_at: saved.starts_at,
      new_ends_at: saved.ends_at,
      new_timezone: saved.timezone,
      new_session_status: saved.session_status,
      new_status: saved.status,
      changed_by: actor.userId,
      changed_by_email: actor.email,
      notes: 'Initial session creation',
    });

    let notifiedCount = 0;
    if (shouldNotifyOnCreate) {
      const recipients = await resolveActiveSessionParticipantIds(actor.client, {
        courseId,
        courseBatchId,
        trainingProgramId,
        trainingBatchId,
        institutionalProgramId,
      });

      if (recipients.length > 0) {
        const formatted = formatSessionScheduleInZone(saved.starts_at, saved.ends_at, saved.timezone);
        const schedText = formatted
          ? ` on ${formatted.dateLabel} at ${formatted.timeLabel} (${formatted.zoneLabel})`
          : '';
        // Explicitly EXCLUDE Zoom URL & password from notification text!
        const notifRes = await dispatchScopedParticipantNotification(actor.client, {
          title: `Live Session Scheduled: ${saved.title}`,
          message: `Scheduled${schedText}. View your Learner Portal to access session details and join when live.`,
          category: session_kind === 'special_live_event' ? 'institutional_event' : 'live_session',
          notificationType:
            session_kind === 'special_live_event' ? 'special_event_scheduled' : 'new_live_class',
          sessionId: saved.id,
          dedupKey: `session:${saved.id}:new:${nextDigest}`,
          targetScope: institutionalProgramId ? 'institutional_program' : 'training_program',
          targetId: institutionalProgramId || trainingProgramId || saved.id,
          actionUrl: '/portal/live-classes',
          createdBy: actor.userId,
          createdByEmail: actor.email,
          recipientUserIds: recipients,
        });
        notifiedCount = notifRes.recipientCount;
      }
    }

    await logAdminActivity({
      adminId: actor.userId,
      adminEmail: actor.email,
      action: 'create_live_session',
      entityType: 'live_session',
      entityId: saved.id,
      details: {
        title: saved.title,
        session_category,
        status: saved.status,
        session_status: saved.session_status,
        notified_count: notifiedCount,
      },
    });

    revalidatePath('/live-classes');
    revalidatePath('/for-schools');
    revalidatePath('/for-colleges');
    revalidatePath('/portal');
    revalidatePath('/portal/live-classes');
    return NextResponse.json({ success: true, session: saved, notifiedCount });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const actor = await resolveSchedulerAuth();
  if (!actor.authorized || !actor.client) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const id = optStr(body?.id);
    if (!id) {
      return NextResponse.json({ success: false, message: 'Session ID is required.' }, { status: 400 });
    }

    const { data: prevData, error: fetchErr } = await actor.client
      .from('live_sessions')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchErr || !prevData) {
      return NextResponse.json({ success: false, message: 'Session not found.' }, { status: 404 });
    }

    const prev = prevData as LiveSessionRow;

    if (!actor.isAdmin && actor.instructorId) {
      const permitted = await resolveInstructorPermittedIds(actor.client, actor.instructorId);
      const allowed =
        prev.instructor_id === actor.instructorId ||
        (prev.course_id && permitted.courseIds.includes(prev.course_id)) ||
        (prev.institutional_program_id && permitted.institutionalIds.includes(prev.institutional_program_id)) ||
        (prev.course_batch_id && permitted.batchIds.includes(prev.course_batch_id));
      if (!allowed) {
        return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
      }
    }

    const title = body?.title !== undefined ? optStr(body.title) : prev.title;
    if (!title || title.length < 2) {
      return NextResponse.json({ success: false, message: 'Class title must be at least 2 characters.' }, { status: 400 });
    }

    const { session_category, session_kind } =
      body?.session_category !== undefined
        ? mapCategoryAndKind(optStr(body.session_category), optStr(body?.session_kind))
        : {
            session_category: prev.session_category || 'regular_training_class',
            session_kind: prev.session_kind,
          };

    const hasDateInput = body?.scheduled_date !== undefined || body?.starts_at !== undefined;
    let startsAt = prev.starts_at;
    let endsAt = prev.ends_at;
    let timezone = optStr(body?.timezone) || prev.timezone || 'Asia/Kolkata';

    if (hasDateInput) {
      const dateCheck = resolveSessionDates({ ...body, timezone });
      if ('error' in dateCheck) {
        return NextResponse.json({ success: false, message: dateCheck.error }, { status: 400 });
      }
      startsAt = dateCheck.startsAt ?? prev.starts_at;
      endsAt = dateCheck.endsAt ?? prev.ends_at;
      timezone = dateCheck.timezone;
    }

    const status = body?.status !== undefined ? normalizeStatus(body.status, true) : prev.status;
    const sessionStatus = (
      body?.session_status !== undefined ? optStr(body.session_status) || prev.session_status : prev.session_status
    ) as LiveSessionWorkflowStatus;
    const meetingUrl = body?.meeting_url !== undefined ? optStr(body.meeting_url) : prev.meeting_url;

    if (
      (status === 'published' && (sessionStatus === 'scheduled' || sessionStatus === 'live')) ||
      (body?.meeting_url !== undefined && meetingUrl)
    ) {
      const zoomErr = validateZoomMeetingUrl(meetingUrl);
      if (zoomErr) {
        return NextResponse.json({ success: false, message: zoomErr }, { status: 400 });
      }
    }

    const nextDigest = computeSessionNotificationDigest({
      title,
      session_category,
      training_program_id: body?.training_program_id !== undefined ? optStr(body.training_program_id) : prev.training_program_id,
      training_batch_id: body?.training_batch_id !== undefined ? optStr(body.training_batch_id) : prev.training_batch_id,
      course_id: body?.course_id !== undefined ? optStr(body.course_id) : prev.course_id,
      course_batch_id: body?.course_batch_id !== undefined ? optStr(body.course_batch_id) : prev.course_batch_id,
      institutional_program_id:
        body?.institutional_program_id !== undefined
          ? optStr(body.institutional_program_id)
          : prev.institutional_program_id,
      starts_at: startsAt,
      ends_at: endsAt,
      timezone,
      session_status: sessionStatus,
      status,
    });

    const scheduleChanged =
      prev.starts_at !== startsAt || prev.ends_at !== endsAt || prev.timezone !== timezone;
    const newlyPublished = prev.status !== 'published' && status === 'published';
    const newlyCancelled = prev.session_status !== 'cancelled' && sessionStatus === 'cancelled';
    const newlyCompleted = prev.session_status !== 'completed' && sessionStatus === 'completed';

    const actionType: LiveSessionHistoryRow['action'] = newlyCancelled
      ? 'cancelled'
      : scheduleChanged
        ? 'rescheduled'
        : newlyCompleted
          ? 'completed'
          : newlyPublished
            ? 'published'
            : 'updated';

    const meaningfulDigestChange = prev.last_notified_hash !== nextDigest;
    const shouldNotify =
      body?.notify_participants !== false &&
      status === 'published' &&
      meaningfulDigestChange &&
      (newlyCancelled ||
        (sessionStatus === 'scheduled' && (newlyPublished || scheduleChanged)));

    const baseUpdates = {
      title,
      session_kind,
      description: body?.description !== undefined ? optStr(body.description) : prev.description,
      thumbnail_url: body?.thumbnail_url !== undefined ? optStr(body.thumbnail_url) : prev.thumbnail_url,
      institution_target:
        body?.institution_target !== undefined ? optStr(body.institution_target) : prev.institution_target,
      instructor_id: body?.instructor_id !== undefined ? optStr(body.instructor_id) : prev.instructor_id,
      starts_at: startsAt,
      ends_at: endsAt,
      timezone,
      meeting_url: meetingUrl,
      visibility_scope: (body?.visibility_scope || prev.visibility_scope) as LiveSessionRow['visibility_scope'],
      session_status: sessionStatus,
      status,
      is_published: status === 'published',
      updated_at: new Date().toISOString(),
    };

    const extendedUpdates = {
      ...baseUpdates,
      session_category,
      meeting_password:
        body?.meeting_password !== undefined ? optStr(body.meeting_password) : prev.meeting_password,
      additional_instructions:
        body?.additional_instructions !== undefined
          ? optStr(body.additional_instructions)
          : prev.additional_instructions,
      last_notified_hash: shouldNotify ? nextDigest : prev.last_notified_hash,
    };

    let updRes = await actor.client
      .from('live_sessions')
      .update(extendedUpdates)
      .eq('id', id)
      .select('*')
      .single();

    if (updRes.error) {
      updRes = await actor.client
        .from('live_sessions')
        .update(baseUpdates)
        .eq('id', id)
        .select('*')
        .single();
    }

    if (updRes.error || !updRes.data) {
      return NextResponse.json(
        { success: false, message: updRes.error?.message || 'Update failed.' },
        { status: 400 }
      );
    }

    const updated = updRes.data as LiveSessionRow;

    if (scheduleChanged || newlyCancelled || newlyPublished || newlyCompleted || prev.status !== status) {
      await logSessionHistory(actor.client, {
        session_id: id,
        action: actionType,
        previous_starts_at: prev.starts_at,
        previous_ends_at: prev.ends_at,
        previous_timezone: prev.timezone,
        previous_session_status: prev.session_status,
        previous_status: prev.status,
        new_starts_at: updated.starts_at,
        new_ends_at: updated.ends_at,
        new_timezone: updated.timezone,
        new_session_status: updated.session_status,
        new_status: updated.status,
        changed_by: actor.userId,
        changed_by_email: actor.email,
        notes: optStr(body?.change_notes) || `Session ${actionType}`,
      });
    }

    let notifiedCount = 0;
    if (shouldNotify) {
      const recipients = await resolveActiveSessionParticipantIds(actor.client, {
        courseId: updated.course_id,
        courseBatchId: updated.course_batch_id,
        trainingProgramId: updated.training_program_id,
        trainingBatchId: updated.training_batch_id,
        institutionalProgramId: updated.institutional_program_id,
      });

      if (recipients.length > 0) {
        const formatted = formatSessionScheduleInZone(updated.starts_at, updated.ends_at, updated.timezone);
        const schedText = formatted
          ? ` to ${formatted.dateLabel} at ${formatted.timeLabel} (${formatted.zoneLabel})`
          : '';

        const notifTitle = newlyCancelled
          ? `Session Cancelled: ${updated.title}`
          : scheduleChanged
            ? `Session Rescheduled: ${updated.title}`
            : `Live Session Scheduled: ${updated.title}`;

        const notifMessage = newlyCancelled
          ? `This live session has been cancelled. Check your Learner Portal (/account) for future schedule updates.`
          : scheduleChanged
            ? `Schedule updated${schedText}. Visit your Learner Portal (/account) for updated session details.`
            : `Scheduled${schedText.replace(/^ to /, ' for ')}. Visit your Learner Portal (/account) to join when live.`;

        const notifType = newlyCancelled
          ? 'class_cancelled'
          : scheduleChanged
            ? 'class_rescheduled'
            : session_kind === 'special_live_event'
              ? 'special_event_scheduled'
              : 'new_live_class';

        const notifRes = await dispatchScopedParticipantNotification(actor.client, {
          title: notifTitle,
          message: notifMessage,
          category:
            newlyCancelled || scheduleChanged
              ? 'schedule_change'
              : session_kind === 'special_live_event'
                ? 'institutional_event'
                : 'live_session',
          notificationType: notifType,
          sessionId: updated.id,
          dedupKey: `session:${updated.id}:${actionType}:${nextDigest}`,
          targetScope: updated.institutional_program_id ? 'institutional_program' : 'training_program',
          targetId: updated.institutional_program_id || updated.training_program_id || updated.id,
          actionUrl: '/portal/live-classes',
          createdBy: actor.userId,
          createdByEmail: actor.email,
          recipientUserIds: recipients,
        });
        notifiedCount = notifRes.recipientCount;
      }
    }

    await logAdminActivity({
      adminId: actor.userId,
      adminEmail: actor.email,
      action: `session_${actionType}`,
      entityType: 'live_session',
      entityId: id,
      details: {
        title: updated.title,
        action: actionType,
        notified_count: notifiedCount,
        deduped: !shouldNotify && status === 'published' && prev.last_notified_hash === nextDigest,
      },
    });

    revalidatePath('/live-classes');
    revalidatePath('/for-schools');
    revalidatePath('/for-colleges');
    revalidatePath('/portal');
    revalidatePath('/portal/live-classes');
    return NextResponse.json({
      success: true,
      session: updated,
      action: actionType,
      notifiedCount,
      notificationDeduped: !shouldNotify && prev.last_notified_hash === nextDigest,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const actor = await resolveSchedulerAuth();
  if (!actor.authorized || !actor.client) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ success: false, message: 'Session ID required.' }, { status: 400 });

  if (!actor.isAdmin && actor.instructorId) {
    const { data: existing } = await actor.client
      .from('live_sessions')
      .select('instructor_id')
      .eq('id', id)
      .maybeSingle();
    if (!existing || existing.instructor_id !== actor.instructorId) {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }
  }

  const { error } = await actor.client.from('live_sessions').delete().eq('id', id);
  if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });

  revalidatePath('/live-classes');
  revalidatePath('/for-schools');
  revalidatePath('/for-colleges');
  revalidatePath('/portal');
  revalidatePath('/portal/live-classes');
  return NextResponse.json({ success: true });
}
