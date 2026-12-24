'use client';

import React from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, ExternalLink, BellRing, X, CalendarClock } from 'lucide-react';
import { getSupabaseRealtimeClient } from '@/lib/supabase/client';
import type { NotificationType } from '@/lib/supabase/types';

export interface NotificationItem {
  recipient_id: string;
  id: string;
  notification_type?: NotificationType;
  session_id?: string | null;
  title: string;
  message: string;
  category: string;
  action_url?: string | null;
  target_route?: string | null;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

const TYPE_LABELS: Record<NotificationType, string> = {
  new_live_class: 'New Live Class',
  class_rescheduled: 'Class Rescheduled',
  class_cancelled: 'Class Cancelled',
  special_event_scheduled: 'Special Event',
  program_update: 'Program Update',
};

const TYPE_STYLES: Record<NotificationType, string> = {
  new_live_class: 'bg-theme-link/10 text-theme-link border-theme-link/25',
  class_rescheduled: 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/25',
  class_cancelled: 'bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/25',
  special_event_scheduled: 'bg-theme-yellow/15 text-theme-heading dark:text-theme-yellow border-theme-yellow/35',
  program_update: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
};

const OPT_IN_STORAGE_KEY = 'hydrosync_browser_notifications_opt_in';
export const NOTIFICATION_SYNC_EVENT = 'hydrosync:notifications-updated';

type RealtimeEventPayload =
  | { kind: 'broadcast'; payload: Partial<NotificationItem> }
  | { kind: 'postgres_insert' };

type SharedRealtimeEntry = {
  refCount: number;
  listeners: Set<(evt: RealtimeEventPayload) => void>;
  disposed: boolean;
  cleanup: () => void;
};

const sharedRealtimeSubscriptions = new Map<string, SharedRealtimeEntry>();
let realtimeSeq = 0;

function attachSharedNotificationRealtime(
  userId: string,
  listener: (evt: RealtimeEventPayload) => void
): () => void {
  const supabase = getSupabaseRealtimeClient();
  if (!supabase || !userId) return () => {};

  let entry = sharedRealtimeSubscriptions.get(userId);
  if (!entry) {
    const newEntry: SharedRealtimeEntry = {
      refCount: 0,
      listeners: new Set(),
      disposed: false,
      cleanup: () => {},
    };
    sharedRealtimeSubscriptions.set(userId, newEntry);
    entry = newEntry;

    let broadcastChannel: ReturnType<typeof supabase.channel> | null = null;
    let pgChannel: ReturnType<typeof supabase.channel> | null = null;

    const start = async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.access_token) {
          await supabase.realtime.setAuth(sessionData.session.access_token);
        }
      } catch {
        // Proceed with current session auth state
      }

      if (newEntry.disposed) return;

      const privateTopic = `user-notifications:${userId}`;
      const existingChannels = supabase.getChannels();
      for (const ch of existingChannels) {
        if (ch.topic === privateTopic || ch.topic === `realtime:${privateTopic}`) {
          await supabase.removeChannel(ch);
        }
      }

      if (newEntry.disposed) return;

      // 1. Private Broadcast channel for instant push notifications
      broadcastChannel = supabase
        .channel(privateTopic, { config: { private: true } })
        .on('broadcast', { event: 'notification_created' }, ({ payload }) => {
          const incoming = (payload || {}) as Partial<NotificationItem>;
          for (const fn of newEntry.listeners) {
            fn({ kind: 'broadcast', payload: incoming });
          }
        })
        .subscribe();

      // 2. Unique Postgres Changes channel so StrictMode/remount never attaches callbacks after subscribe()
      const pgTopic = `user-notifications-pg:${userId}:${++realtimeSeq}`;
      pgChannel = supabase
        .channel(pgTopic)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notification_recipients',
            filter: `user_id=eq.${userId}`,
          },
          () => {
            for (const fn of newEntry.listeners) {
              fn({ kind: 'postgres_insert' });
            }
          }
        )
        .subscribe();
    };

    newEntry.cleanup = () => {
      newEntry.disposed = true;
      if (broadcastChannel) supabase.removeChannel(broadcastChannel);
      if (pgChannel) supabase.removeChannel(pgChannel);
    };

    start();
  }

  entry.refCount += 1;
  entry.listeners.add(listener);

  return () => {
    const current = sharedRealtimeSubscriptions.get(userId);
    if (!current) return;
    current.listeners.delete(listener);
    current.refCount -= 1;
    if (current.refCount <= 0) {
      current.cleanup();
      sharedRealtimeSubscriptions.delete(userId);
    }
  };
}

export function NotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [toastItem, setToastItem] = React.useState<NotificationItem | null>(null);
  const [browserOptIn, setBrowserOptIn] = React.useState(false);
  const [browserPermission, setBrowserPermission] = React.useState<NotificationPermission | 'unsupported'>('default');

  const panelRef = React.useRef<HTMLDivElement>(null);
  const knownIdsRef = React.useRef<Set<string>>(new Set());

  const fetchNotifications = React.useCallback(async (announceNew = false) => {
    try {
      const res = await fetch('/api/learner/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.success) return;

      const fetched: NotificationItem[] = data.notifications || [];
      if (announceNew && knownIdsRef.current.size > 0) {
        const brandNew = fetched.find((n) => !knownIdsRef.current.has(n.recipient_id) && !n.is_read);
        if (brandNew) {
          setToastItem(brandNew);
        }
      }
      knownIdsRef.current = new Set(fetched.map((n) => n.recipient_id));
      setItems(fetched);
      setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : fetched.filter((n) => !n.is_read).length);
    } finally {
      setLoading(false);
    }
  }, []);

  // Read explicit browser opt-in state (NEVER auto-request permission)
  React.useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPermission('unsupported');
      return;
    }
    setBrowserPermission(window.Notification.permission);
    const saved = window.localStorage.getItem(OPT_IN_STORAGE_KEY) === 'true';
    setBrowserOptIn(saved && window.Notification.permission === 'granted');
  }, []);

  // Initial hydrate
  React.useEffect(() => {
    if (!userId) return;
    fetchNotifications(false);
  }, [userId, fetchNotifications]);

  // Listen for cross-component notification updates (e.g. from /account panel)
  React.useEffect(() => {
    const onSync = () => {
      fetchNotifications(false);
    };
    window.addEventListener(NOTIFICATION_SYNC_EVENT, onSync);
    return () => window.removeEventListener(NOTIFICATION_SYNC_EVENT, onSync);
  }, [fetchNotifications]);

  // Trigger optional desktop alert ONLY when explicitly opted-in and granted
  const fireOptInDesktopAlert = React.useCallback(
    (item: NotificationItem) => {
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted' &&
        browserOptIn
      ) {
        try {
          new window.Notification(item.title, {
            body: item.message,
            tag: item.recipient_id,
          });
        } catch {
          // Ignore environments disallowing Notification constructor
        }
      }
    },
    [browserOptIn]
  );

  // Subscribe via reference-counted user-specific Supabase Realtime channels
  React.useEffect(() => {
    if (!userId) return;

    const isVisibleInstance = () =>
      Boolean(panelRef.current && panelRef.current.offsetParent !== null);

    return attachSharedNotificationRealtime(userId, (evt) => {
      if (evt.kind === 'postgres_insert') {
        fetchNotifications(isVisibleInstance());
        window.dispatchEvent(new CustomEvent(NOTIFICATION_SYNC_EVENT));
        return;
      }

      const incoming = evt.payload;
      if (!incoming?.recipient_id || !incoming?.title) return;
      if (knownIdsRef.current.has(incoming.recipient_id)) return;

      const normalized: NotificationItem = {
        recipient_id: incoming.recipient_id,
        id: incoming.id || incoming.recipient_id,
        notification_type: incoming.notification_type || 'program_update',
        session_id: incoming.session_id || null,
        title: incoming.title,
        message: incoming.message || '',
        category: incoming.category || 'announcement',
        action_url: incoming.action_url || '/portal/live-classes',
        target_route: incoming.action_url || '/portal/live-classes',
        is_read: false,
        read_at: null,
        created_at: incoming.created_at || new Date().toISOString(),
      };

      knownIdsRef.current.add(normalized.recipient_id);
      setItems((prev) => [normalized, ...prev]);
      setUnreadCount((c) => c + 1);
      if (isVisibleInstance()) {
        setToastItem(normalized);
        fireOptInDesktopAlert(normalized);
      }
      window.dispatchEvent(new CustomEvent(NOTIFICATION_SYNC_EVENT));
    });
  }, [userId, fetchNotifications, fireOptInDesktopAlert]);

  // Auto-dismiss in-app toast
  React.useEffect(() => {
    if (!toastItem) return;
    const t = setTimeout(() => setToastItem(null), 6500);
    return () => clearTimeout(t);
  }, [toastItem]);

  // Close dropdown on outside click or Escape
  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleMarkRead = async (recipientId?: string) => {
    const res = await fetch('/api/learner/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recipientId ? { recipient_id: recipientId } : { mark_all: true }),
    });
    if (!res.ok) return;

    const now = new Date().toISOString();
    if (recipientId) {
      let wasUnread = false;
      setItems((prev) =>
        prev.map((n) => {
          if (n.recipient_id === recipientId) {
            wasUnread = !n.is_read;
            return { ...n, is_read: true, read_at: n.read_at || now };
          }
          return n;
        })
      );
      if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    } else {
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true, read_at: n.read_at || now })));
      setUnreadCount(0);
    }
    window.dispatchEvent(new CustomEvent(NOTIFICATION_SYNC_EVENT));
  };

  // Explicit user-clicked opt-in only
  const handleToggleBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (browserOptIn) {
      window.localStorage.setItem(OPT_IN_STORAGE_KEY, 'false');
      setBrowserOptIn(false);
      return;
    }

    const permission =
      window.Notification.permission === 'granted'
        ? 'granted'
        : await window.Notification.requestPermission();
    setBrowserPermission(permission);
    if (permission === 'granted') {
      window.localStorage.setItem(OPT_IN_STORAGE_KEY, 'true');
      setBrowserOptIn(true);
    }
  };

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-elevated text-theme-body hover:text-theme-heading transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-theme-yellow text-[#07152B] text-[10px] font-bold flex items-center justify-center leading-none shadow-sm"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications panel"
          className="absolute right-0 top-11 w-[340px] sm:w-[390px] max-h-[78vh] flex flex-col rounded-2xl border border-theme-border bg-theme-surface shadow-2xl overflow-hidden z-[90]"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-theme-divider flex items-center justify-between gap-2 bg-theme-bg-alt/60">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-theme-link" />
              <span className="text-sm font-bold text-theme-heading font-heading">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-theme-link/15 text-theme-link">
                  {unreadCount} unread
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => handleMarkRead()}
                className="inline-flex items-center gap-1 text-xs font-medium text-theme-link hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {/* Explicit Opt-in Browser Alert Control */}
          {browserPermission !== 'unsupported' && browserPermission !== 'denied' && (
            <div className="px-4 py-2 border-b border-theme-divider/60 bg-theme-bg/50 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-theme-muted">Desktop browser alerts</span>
              <button
                type="button"
                onClick={handleToggleBrowserAlerts}
                className={`px-2.5 py-1 rounded-md border font-medium transition-colors cursor-pointer ${
                  browserOptIn
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-theme-border bg-theme-surface text-theme-body hover:text-theme-heading'
                }`}
              >
                {browserOptIn ? 'Enabled' : 'Enable Alerts'}
              </button>
            </div>
          )}

          {/* List */}
          <div className="flex-1 overflow-y-auto divide-y divide-theme-divider/70">
            {loading ? (
              <div className="p-6 text-center text-xs text-theme-muted">Loading notifications...</div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center space-y-1.5">
                <CalendarClock className="w-6 h-6 mx-auto text-theme-muted/60" />
                <p className="text-xs font-medium text-theme-heading">No notifications yet</p>
                <p className="text-[11px] text-theme-muted">
                  Live class schedules and updates for your active enrollments will appear here.
                </p>
              </div>
            ) : (
              items.slice(0, 15).map((n) => {
                const nType = (n.notification_type || 'program_update') as NotificationType;
                const badgeClass = TYPE_STYLES[nType] || TYPE_STYLES.program_update;
                const targetRoute = n.action_url || n.target_route || '/portal/live-classes';

                return (
                  <div
                    key={n.recipient_id}
                    className={`p-3.5 transition-colors ${
                      n.is_read ? 'bg-theme-surface opacity-80' : 'bg-theme-link/[0.04]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold border ${badgeClass}`}
                      >
                        {TYPE_LABELS[nType] || 'Update'}
                      </span>
                      <span className="text-[10px] font-mono text-theme-muted shrink-0">
                        {new Date(n.created_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <Link
                      href={targetRoute}
                      onClick={() => {
                        if (!n.is_read) handleMarkRead(n.recipient_id);
                        setOpen(false);
                      }}
                      className="block mt-1.5 group"
                    >
                      <div className="flex items-center gap-1.5">
                        {!n.is_read && (
                          <span className="w-2 h-2 rounded-full bg-theme-link shrink-0" aria-label="Unread" />
                        )}
                        <p className="text-xs font-semibold text-theme-heading group-hover:text-theme-link transition-colors line-clamp-1">
                          {n.title}
                        </p>
                      </div>
                      <p className="text-[11px] text-theme-body mt-0.5 line-clamp-2">{n.message}</p>
                    </Link>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <Link
                        href={targetRoute}
                        onClick={() => {
                          if (!n.is_read) handleMarkRead(n.recipient_id);
                          setOpen(false);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-theme-link hover:underline"
                      >
                        Open class / portal <ExternalLink className="w-3 h-3" />
                      </Link>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n.recipient_id)}
                          className="text-[11px] text-theme-muted hover:text-theme-heading cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-theme-divider bg-theme-bg-alt/50 text-center">
            <Link
              href="/portal/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-theme-link hover:underline"
            >
              View full notification history
            </Link>
          </div>
        </div>
      )}

      {/* Real-time In-App Toast */}
      {toastItem && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[110] w-[320px] sm:w-[360px] rounded-xl border border-theme-link/40 bg-theme-surface p-4 shadow-2xl space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-theme-link text-xs font-bold">
              <BellRing className="w-3.5 h-3.5" />
              <span>New Notification</span>
            </div>
            <button
              type="button"
              onClick={() => setToastItem(null)}
              aria-label="Dismiss notification toast"
              className="text-theme-muted hover:text-theme-heading cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-sm font-semibold text-theme-heading">{toastItem.title}</p>
          <p className="text-xs text-theme-body line-clamp-2">{toastItem.message}</p>
          <div className="flex items-center justify-end gap-3 pt-1">
            <Link
              href={toastItem.action_url || '/portal/live-classes'}
              onClick={() => {
                handleMarkRead(toastItem.recipient_id);
                setToastItem(null);
              }}
              className="text-xs font-semibold text-theme-link hover:underline"
            >
              Open &amp; mark read →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
