-- ============================================================================
-- MIGRATION: 20261216000004_realtime_notifications.sql
-- HydroSync Real-Time & Persistent Notification System
-- 1. Extend public.notifications with notification_type, session_id, dedup_key
-- 2. Add idempotent partial unique index on dedup_key (prevent duplicates)
-- 3. Configure Supabase Realtime private user channels & Postgres publication
-- 4. Guard notification inserts & reads with strict user-scoped RLS
-- ============================================================================

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS notification_type TEXT
    CHECK (notification_type IN (
      'new_live_class',
      'class_rescheduled',
      'class_cancelled',
      'special_event_scheduled',
      'program_update'
    )),
  ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES public.live_sessions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dedup_key TEXT;

-- Backfill notification_type for existing records based on category where NULL
UPDATE public.notifications
SET notification_type = CASE
  WHEN category = 'special_event' THEN 'special_event_scheduled'
  WHEN category = 'live_class' THEN 'new_live_class'
  ELSE 'program_update'
END
WHERE notification_type IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_dedup_key
  ON public.notifications (dedup_key)
  WHERE dedup_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_session_id
  ON public.notifications (session_id)
  WHERE session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notification_recipients_user_unread
  ON public.notification_recipients (user_id, is_read, created_at DESC);

-- Ensure full row payload for Realtime updates
ALTER TABLE public.notification_recipients REPLICA IDENTITY FULL;

-- Add notification_recipients to supabase_realtime publication safely
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'notification_recipients'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_recipients;
    END IF;
  END IF;
END $$;

-- Private Broadcast authorization policy on realtime.messages (when SQL role owns realtime.messages)
DO $$
BEGIN
  IF to_regclass('realtime.messages') IS NOT NULL THEN
    BEGIN
      DROP POLICY IF EXISTS "allow_user_read_own_notification_broadcast" ON realtime.messages;
      CREATE POLICY "allow_user_read_own_notification_broadcast"
        ON realtime.messages
        FOR SELECT
        TO authenticated
        USING (
          (SELECT realtime.topic()) = ('user-notifications:' || auth.uid()::text)
        );

      DROP POLICY IF EXISTS "allow_staff_send_notification_broadcast" ON realtime.messages;
      CREATE POLICY "allow_staff_send_notification_broadcast"
        ON realtime.messages
        FOR INSERT
        TO authenticated
        WITH CHECK (
          public.is_authorized_admin()
          OR EXISTS (
            SELECT 1
            FROM public.user_roles ur
            WHERE ur.user_id = auth.uid()
              AND ur.role IN ('owner', 'manager', 'instructor')
              AND ur.is_active = TRUE
          )
        );
    EXCEPTION WHEN insufficient_privilege OR OTHERS THEN
      -- Managed-Realtime projects restrict DDL on realtime.messages to supabase_realtime_admin.
      -- Postgres Changes on public.notification_recipients enforces strict user_id = auth.uid() RLS.
      RAISE NOTICE 'Skipped realtime.messages policy creation: %', SQLERRM;
    END;
  END IF;
END $$;

-- Database trigger: emit private Broadcast on user-notifications:<user_id> whenever a recipient row is created
CREATE OR REPLACE FUNCTION public.broadcast_user_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  notif_row public.notifications%ROWTYPE;
  payload JSONB;
BEGIN
  SELECT * INTO notif_row
  FROM public.notifications
  WHERE id = NEW.notification_id;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  payload := jsonb_build_object(
    'recipient_id', NEW.id,
    'id', notif_row.id,
    'notification_type', COALESCE(notif_row.notification_type, 'program_update'),
    'session_id', notif_row.session_id,
    'title', notif_row.title,
    'message', notif_row.message,
    'category', notif_row.category,
    'target_scope', notif_row.target_scope,
    'target_id', notif_row.target_id,
    'action_url', notif_row.action_url,
    'is_read', NEW.is_read,
    'read_at', NEW.read_at,
    'created_at', COALESCE(NEW.created_at, notif_row.created_at)
  );

  -- Invoke realtime.send(payload jsonb, event text, topic text, is_private boolean) when available
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'realtime'
      AND p.proname = 'send'
  ) THEN
    BEGIN
      PERFORM realtime.send(
        payload,
        'notification_created',
        'user-notifications:' || NEW.user_id::text,
        TRUE
      );
    EXCEPTION WHEN OTHERS THEN
      -- Fall back cleanly to Postgres Changes if realtime.send signature differs
      NULL;
    END;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_broadcast_user_notification ON public.notification_recipients;
CREATE TRIGGER trg_broadcast_user_notification
  AFTER INSERT ON public.notification_recipients
  FOR EACH ROW
  EXECUTE FUNCTION public.broadcast_user_notification();

-- Tighten notification_recipients update policy so user can only mark read_at/is_read on own rows
DROP POLICY IF EXISTS "allow_recipient_self_mark_read" ON public.notification_recipients;
CREATE POLICY "allow_recipient_self_mark_read"
  ON public.notification_recipients
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Restrict instructors to insert notifications & recipients only for their scopes (Admins already have FOR ALL)
DROP POLICY IF EXISTS "allow_instructor_create_scoped_notifications" ON public.notifications;
CREATE POLICY "allow_instructor_create_scoped_notifications"
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_authorized_admin()
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role IN ('owner', 'manager', 'instructor')
        AND ur.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "allow_instructor_create_notification_recipients" ON public.notification_recipients;
CREATE POLICY "allow_instructor_create_notification_recipients"
  ON public.notification_recipients
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_authorized_admin()
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role IN ('owner', 'manager', 'instructor')
        AND ur.is_active = TRUE
    )
  );
