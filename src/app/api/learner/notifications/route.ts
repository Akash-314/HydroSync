import { NextRequest, NextResponse } from 'next/server';
import { verifyPublicUserSession } from '@/lib/supabase/auth-guard';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { deriveNotificationType } from '@/lib/supabase/services/notifications';

export async function GET() {
  const session = await verifyPublicUserSession();
  if (!session.authenticated || !session.user) {
    return NextResponse.json({ success: false, message: 'Authentication required.' }, { status: 401 });
  }

  const supabase = await createAdminServerClient();
  let res = await supabase
    .from('notification_recipients')
    .select(
      'id, is_read, read_at, created_at, notifications(id, notification_type, session_id, title, message, category, target_scope, target_id, action_url, created_at)'
    )
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false })
    .limit(60);

  // Graceful fallback before 20261216000004 migration is executed
  if (
    res.error &&
    (res.error.code === '42703' ||
      res.error.message.includes('notification_type') ||
      res.error.message.includes('session_id'))
  ) {
    res = (await supabase
      .from('notification_recipients')
      .select(
        'id, is_read, read_at, created_at, notifications(id, title, message, category, target_scope, target_id, action_url, created_at)'
      )
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(60)) as any;
  }

  if (res.error) {
    return NextResponse.json({ success: false, message: res.error.message }, { status: 400 });
  }

  const items = (res.data || [])
    .filter((r: any) => Boolean(r.notifications))
    .map((r: any) => {
      const n = r.notifications;
      const notification_type = deriveNotificationType(n.notification_type, n.category, n.title);
      return {
        recipient_id: r.id,
        is_read: Boolean(r.is_read),
        read_at: r.read_at || null,
        id: n.id,
        notification_type,
        session_id: n.session_id || null,
        title: n.title,
        message: n.message,
        category: n.category,
        target_scope: n.target_scope,
        target_id: n.target_id,
        action_url: n.action_url || '/portal/live-classes',
        target_route: n.action_url || '/portal/live-classes',
        created_at: r.created_at || n.created_at,
      };
    });

  const unreadCount = items.filter((n) => !n.is_read).length;

  return NextResponse.json(
    {
      success: true,
      notifications: items,
      unreadCount,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function PATCH(req: NextRequest) {
  const session = await verifyPublicUserSession();
  if (!session.authenticated || !session.user) {
    return NextResponse.json({ success: false, message: 'Authentication required.' }, { status: 401 });
  }

  const supabase = await createAdminServerClient();
  const body = await req.json();
  const recipientId = typeof body?.recipient_id === 'string' ? body.recipient_id : null;
  const markAll = Boolean(body?.mark_all);
  const now = new Date().toISOString();

  if (markAll) {
    const { error } = await supabase
      .from('notification_recipients')
      .update({ is_read: true, read_at: now })
      .eq('user_id', session.user.id)
      .eq('is_read', false);
    if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    return NextResponse.json({ success: true });
  }

  if (!recipientId) {
    return NextResponse.json({ success: false, message: 'recipient_id or mark_all required.' }, { status: 400 });
  }

  const { error } = await supabase
    .from('notification_recipients')
    .update({ is_read: true, read_at: now })
    .eq('id', recipientId)
    .eq('user_id', session.user.id);

  if (error) return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
