/**
 * HydroSync Innovations LLP — Scoped Participant Notification Dispatcher
 *
 * Uses the unified `notifications` + `notification_recipients` tables across
 * Courses, Internships, and School/College Continuous Learning without creating
 * duplicate notification subsystems. Strictly delivers ONLY to active enrolled
 * participants in the target program or batch.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, NotificationRow, NotificationType } from '../types';

type DbClient = SupabaseClient<Database>;

export async function resolveActiveInstitutionalParticipantIds(
  client: DbClient,
  institutionalProgramId: string,
  trainingProgramId?: string | null,
  batchId?: string | null
): Promise<string[]> {
  const userIds = new Set<string>();

  // 1. Active enrollments in unified enrollments table
  const { data: legacyActive } = await client
    .from('enrollments')
    .select('user_id')
    .eq('program_type', 'institutional_program')
    .eq('institutional_program_id', institutionalProgramId)
    .eq('status', 'active');

  for (const row of legacyActive || []) {
    if (row.user_id) userIds.add(row.user_id);
  }

  // 2. Active enrollments in training_enrollments (resolved via synced training_program_id)
  let tpId = trainingProgramId || null;
  if (!tpId) {
    const { data: tp } = await client
      .from('training_programs')
      .select('id')
      .eq('legacy_institutional_id', institutionalProgramId)
      .maybeSingle();
    tpId = tp?.id || null;
  }

  if (tpId) {
    let teQuery = client
      .from('training_enrollments')
      .select('user_id')
      .eq('program_id', tpId)
      .eq('status', 'active');

    if (batchId) {
      teQuery = teQuery.eq('batch_id', batchId);
    }

    const { data: teActive } = await teQuery;
    for (const row of teActive || []) {
      if (row.user_id) userIds.add(row.user_id);
    }
  }

  return Array.from(userIds);
}

export async function resolveActiveSessionParticipantIds(
  client: DbClient,
  params: {
    courseId?: string | null;
    courseBatchId?: string | null;
    trainingProgramId?: string | null;
    trainingBatchId?: string | null;
    institutionalProgramId?: string | null;
    internshipProgramId?: string | null;
    internshipBatchId?: string | null;
  }
): Promise<string[]> {
  const userIds = new Set<string>();

  if (params.institutionalProgramId) {
    const instIds = await resolveActiveInstitutionalParticipantIds(
      client,
      params.institutionalProgramId,
      params.trainingProgramId,
      params.trainingBatchId
    );
    for (const uid of instIds) userIds.add(uid);
  }

  if (params.internshipProgramId) {
    let iQuery = client
      .from('internship_enrollments')
      .select('user_id')
      .eq('program_id', params.internshipProgramId)
      .eq('status', 'active');
    if (params.internshipBatchId) {
      iQuery = iQuery.eq('batch_id', params.internshipBatchId);
    }
    const { data: iRows } = await iQuery;
    for (const r of iRows || []) {
      if (r.user_id) userIds.add(r.user_id);
    }
  }

  if (params.courseId) {
    let eQuery = client
      .from('enrollments')
      .select('user_id')
      .eq('program_type', 'course')
      .eq('course_id', params.courseId)
      .eq('status', 'active');
    if (params.courseBatchId) {
      eQuery = eQuery.eq('course_batch_id', params.courseBatchId);
    }
    const { data: eRows } = await eQuery;
    for (const r of eRows || []) {
      if (r.user_id) userIds.add(r.user_id);
    }
  }

  if (params.trainingProgramId) {
    let teQuery = client
      .from('training_enrollments')
      .select('user_id')
      .eq('program_id', params.trainingProgramId)
      .eq('status', 'active');
    if (params.trainingBatchId) {
      teQuery = teQuery.eq('batch_id', params.trainingBatchId);
    }
    const { data: teRows } = await teQuery;
    for (const r of teRows || []) {
      if (r.user_id) userIds.add(r.user_id);
    }
  }

  return Array.from(userIds);
}

export function deriveNotificationType(
  explicitType?: string | null,
  category?: string | null,
  title?: string | null
): NotificationType {
  if (
    explicitType === 'new_live_class' ||
    explicitType === 'class_rescheduled' ||
    explicitType === 'class_cancelled' ||
    explicitType === 'special_event_scheduled' ||
    explicitType === 'program_update'
  ) {
    return explicitType;
  }
  const t = (title || '').toLowerCase();
  if (t.includes('cancel')) return 'class_cancelled';
  if (t.includes('reschedul')) return 'class_rescheduled';
  if (category === 'institutional_event') return 'special_event_scheduled';
  if (category === 'schedule_change') return 'class_rescheduled';
  if (category === 'live_session') return 'new_live_class';
  return 'program_update';
}

export async function dispatchScopedParticipantNotification(
  client: DbClient,
  params: {
    title: string;
    message: string;
    category: NotificationRow['category'];
    notificationType?: NotificationType;
    sessionId?: string | null;
    dedupKey?: string | null;
    targetScope: NotificationRow['target_scope'];
    targetId: string | null;
    actionUrl?: string | null;
    createdBy: string;
    createdByEmail: string;
    recipientUserIds: string[];
  }
): Promise<{
  notification: NotificationRow | null;
  recipientCount: number;
  deduped?: boolean;
  error?: string;
}> {
  const uniqueUserIds = Array.from(new Set(params.recipientUserIds.filter(Boolean)));
  if (uniqueUserIds.length === 0) {
    return { notification: null, recipientCount: 0 };
  }

  const dedupKey = params.dedupKey?.trim() || null;
  if (dedupKey) {
    const existingCheck = await client
      .from('notifications')
      .select('*')
      .eq('dedup_key', dedupKey)
      .maybeSingle();

    if (!existingCheck.error && existingCheck.data) {
      return {
        notification: existingCheck.data as NotificationRow,
        recipientCount: 0,
        deduped: true,
      };
    }
  }

  const notificationType = deriveNotificationType(
    params.notificationType,
    params.category,
    params.title
  );

  const baseInsert = {
    title: params.title.trim(),
    message: params.message.trim(),
    category: params.category,
    target_scope: params.targetScope,
    target_id: params.targetId,
    action_url: params.actionUrl || '/portal/live-classes',
    created_by: params.createdBy,
    created_by_email: params.createdByEmail,
  };

  const extendedInsert = {
    ...baseInsert,
    notification_type: notificationType,
    session_id: params.sessionId || null,
    dedup_key: dedupKey,
  };

  let res = await client.from('notifications').insert(extendedInsert).select('*').single();

  // Duplicate dedup_key race guard (PostgreSQL unique violation 23505)
  if (res.error?.code === '23505') {
    const existing = dedupKey
      ? await client.from('notifications').select('*').eq('dedup_key', dedupKey).maybeSingle()
      : { data: null };
    return {
      notification: (existing.data as NotificationRow) || null,
      recipientCount: 0,
      deduped: true,
    };
  }

  // Fallback gracefully if new columns haven't been migrated in remote PostgREST schema yet
  if (
    res.error &&
    (res.error.code === '42703' ||
      res.error.message.includes('notification_type') ||
      res.error.message.includes('dedup_key') ||
      res.error.message.includes('session_id'))
  ) {
    res = await client.from('notifications').insert(baseInsert).select('*').single();
  }

  // Fallback gracefully if institutional_program constraint hasn't been migrated yet
  if (res.error && params.targetScope === 'institutional_program') {
    res = await client
      .from('notifications')
      .insert({ ...baseInsert, target_scope: 'training_program' })
      .select('*')
      .single();
  }

  if (res.error || !res.data) {
    return {
      notification: null,
      recipientCount: 0,
      error: res.error?.message || 'Could not create notification.',
    };
  }

  const notification = res.data as NotificationRow;
  const recipientRows = uniqueUserIds.map((uid) => ({
    notification_id: notification.id,
    user_id: uid,
    is_read: false,
  }));

  const { error: recErr } = await client
    .from('notification_recipients')
    .upsert(recipientRows, { onConflict: 'notification_id,user_id' });

  if (recErr) {
    return {
      notification,
      recipientCount: 0,
      error: recErr.message,
    };
  }

  return {
    notification,
    recipientCount: uniqueUserIds.length,
  };
}
