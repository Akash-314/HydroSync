import { NextRequest, NextResponse } from 'next/server';
import {
  verifyAdminSession,
  verifyInstructorSession,
  getAdminDbClient,
  logAdminActivity,
} from '@/lib/supabase/auth-guard';
import { optStr } from '@/lib/cms/validators';
import {
  dispatchScopedParticipantNotification,
  resolveActiveSessionParticipantIds,
} from '@/lib/supabase/services/notifications';
import type { NotificationRow } from '@/lib/supabase/types';

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'course_manager']);
    const instAuth = adminAuth.authenticated ? null : await verifyInstructorSession();

    const isAdmin = Boolean(adminAuth.authenticated && adminAuth.adminUser);
    const isInstructor = Boolean(instAuth?.authenticated && instAuth.user && instAuth.instructor);

    if (!isAdmin && !isInstructor) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const actorId = isAdmin ? adminAuth.adminUser!.id : instAuth!.user!.id;
    const actorEmail = isAdmin
      ? adminAuth.adminUser!.email
      : instAuth!.user!.email || instAuth!.instructor!.email || 'instructor@hydrosync.in';

    const body = await req.json();
    const title = optStr(body?.title);
    const message = optStr(body?.message);
    const scope = optStr(body?.target_scope) as NotificationRow['target_scope'] | null;
    const targetId = optStr(body?.target_id);
    const batchId = optStr(body?.batch_id);
    const dedupKey = optStr(body?.dedup_key);
    const actionUrl = optStr(body?.action_url) || '/account';

    if (!title || !message || !targetId || !scope) {
      return NextResponse.json(
        { success: false, message: 'title, message, target_scope, and target_id are required.' },
        { status: 400 }
      );
    }

    // Security guard: prevent meeting credentials/URLs from leaking into persistent notifications
    const combinedLower = `${title} ${message}`.toLowerCase();
    if (
      combinedLower.includes('zoom.us/j/') ||
      combinedLower.includes('passcode') ||
      combinedLower.includes('meeting password')
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Security policy: Zoom links and meeting passwords must never be placed inside notifications.',
        },
        { status: 400 }
      );
    }

    const client = await getAdminDbClient();
    if (!client) {
      return NextResponse.json({ success: false, message: 'Database unavailable.' }, { status: 500 });
    }

    // If instructor (non-admin), verify they are assigned to the target program
    if (!isAdmin && isInstructor && instAuth?.instructor) {
      const { data: assigned } = await client
        .from('instructor_assignments')
        .select('id')
        .eq('instructor_id', instAuth.instructor.id)
        .eq('is_active', true)
        .or(
          `course_id.eq.${targetId},training_program_id.eq.${targetId},institutional_program_id.eq.${targetId}`
        )
        .limit(1);

      if (!assigned || assigned.length === 0) {
        return NextResponse.json(
          { success: false, message: 'You are not assigned to this program.' },
          { status: 403 }
        );
      }
    }

    const recipients = await resolveActiveSessionParticipantIds(client, {
      courseId: scope === 'training_program' ? targetId : null,
      courseBatchId: scope === 'training_batch' ? batchId || targetId : null,
      trainingProgramId: scope === 'training_program' ? targetId : null,
      trainingBatchId: scope === 'training_batch' ? batchId || targetId : null,
      institutionalProgramId: scope === 'institutional_program' ? targetId : null,
      internshipProgramId: scope === 'internship_program' ? targetId : null,
      internshipBatchId: scope === 'internship_batch' ? batchId || targetId : null,
    });

    if (recipients.length === 0) {
      return NextResponse.json({
        success: true,
        recipientCount: 0,
        message: 'No active enrolled participants found in target scope; 0 notifications created.',
      });
    }

    const result = await dispatchScopedParticipantNotification(client, {
      title,
      message,
      category: 'announcement',
      notificationType: 'program_update',
      dedupKey,
      targetScope: scope,
      targetId,
      actionUrl,
      createdBy: actorId,
      createdByEmail: actorEmail,
      recipientUserIds: recipients,
    });

    if (result.error) {
      return NextResponse.json({ success: false, message: result.error }, { status: 400 });
    }

    await logAdminActivity({
      adminId: actorId,
      adminEmail: actorEmail,
      action: 'send_program_update_notification',
      entityType: 'notification',
      entityId: result.notification?.id || targetId,
      details: {
        target_scope: scope,
        target_id: targetId,
        recipient_count: result.recipientCount,
        deduped: Boolean(result.deduped),
      },
    });

    return NextResponse.json({
      success: true,
      notification: result.notification,
      recipientCount: result.recipientCount,
      deduped: Boolean(result.deduped),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Notification dispatch failed.' },
      { status: 500 }
    );
  }
}
