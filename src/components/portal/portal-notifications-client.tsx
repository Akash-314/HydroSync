'use client';

import React from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NOTIFICATION_SYNC_EVENT, type NotificationItem } from '@/components/shared/notification-bell';

const OPT_IN_STORAGE_KEY = 'hydrosync_browser_notifications_opt_in';

export function PortalNotificationsClient({
  initialItems,
}: {
  initialItems: NotificationItem[];
}) {
  const [items, setItems] = React.useState<NotificationItem[]>(initialItems);
  const [browserOptIn, setBrowserOptIn] = React.useState(false);
  const [browserPermission, setBrowserPermission] = React.useState<NotificationPermission | 'unsupported'>('default');

  const unreadCount = items.filter((n) => !n.is_read).length;

  React.useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPermission('unsupported');
      return;
    }
    setBrowserPermission(window.Notification.permission);
    setBrowserOptIn(
      window.localStorage.getItem(OPT_IN_STORAGE_KEY) === 'true' &&
        window.Notification.permission === 'granted'
    );
  }, []);

  React.useEffect(() => {
    const sync = async () => {
      const res = await fetch('/api/learner/notifications', { cache: 'no-store' }).catch(() => null);
      const data = await res?.json().catch(() => null);
      if (data?.success) {
        setItems(data.notifications || []);
      }
    };
    window.addEventListener(NOTIFICATION_SYNC_EVENT, sync);
    return () => window.removeEventListener(NOTIFICATION_SYNC_EVENT, sync);
  }, []);

  const handleMarkRead = async (recipientId?: string) => {
    const res = await fetch('/api/learner/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recipientId ? { recipient_id: recipientId } : { mark_all: true }),
    });
    if (!res.ok) return;

    const now = new Date().toISOString();
    if (recipientId) {
      setItems((prev) =>
        prev.map((n) => (n.recipient_id === recipientId ? { ...n, is_read: true, read_at: n.read_at || now } : n))
      );
    } else {
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true, read_at: n.read_at || now })));
    }
    window.dispatchEvent(new CustomEvent(NOTIFICATION_SYNC_EVENT));
  };

  const handleToggleBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (browserOptIn) {
      window.localStorage.setItem(OPT_IN_STORAGE_KEY, 'false');
      setBrowserOptIn(false);
      return;
    }
    const perm =
      window.Notification.permission === 'granted'
        ? 'granted'
        : await window.Notification.requestPermission();
    setBrowserPermission(perm);
    if (perm === 'granted') {
      window.localStorage.setItem(OPT_IN_STORAGE_KEY, 'true');
      setBrowserOptIn(true);
    }
  };

  return (
    <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-theme-divider">
        <div className="flex items-center gap-2.5">
          <Bell className="h-5 w-5 text-theme-link" />
          <div>
            <h2 className="text-xl font-bold font-heading text-theme-heading">
              Notification Center
            </h2>
            <p className="text-xs text-theme-muted">
              {unreadCount} unread · Notifications remain in your history after reading.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {browserPermission !== 'unsupported' && browserPermission !== 'denied' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleBrowserAlerts}
              className="text-xs"
            >
              {browserOptIn ? 'Desktop Alerts: Enabled' : 'Enable Desktop Alerts'}
            </Button>
          )}
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleMarkRead()}
              className="text-xs gap-1.5"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <p className="text-sm font-semibold text-theme-heading">No notifications yet</p>
          <p className="text-xs text-theme-muted max-w-md mx-auto">
            Live class schedules, reschedules, special institutional events, and updates for your active enrollments will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => {
            const label = (n.notification_type || n.category || 'program_update').replaceAll('_', ' ');
            const targetHref = n.action_url || n.target_route || '/portal/live-classes';
            return (
              <div
                key={n.recipient_id}
                className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  n.is_read
                    ? 'border-theme-border bg-theme-bg opacity-85'
                    : 'border-theme-link/40 bg-theme-link/5'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-theme-surface border border-theme-border font-mono uppercase text-[10px] text-theme-link">
                      {label}
                    </span>
                    <span className="font-mono text-[10px] text-theme-muted">
                      {new Date(n.created_at).toLocaleString('en-IN')}
                    </span>
                    {n.read_at && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Read
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-theme-heading text-sm">{n.title}</p>
                  <p className="text-xs text-theme-body">{n.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={targetHref}
                    onClick={() => {
                      if (!n.is_read) handleMarkRead(n.recipient_id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-elevated text-xs text-theme-link font-medium transition-colors"
                  >
                    Open <ExternalLink className="h-3 w-3" />
                  </Link>
                  {!n.is_read && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleMarkRead(n.recipient_id)}
                      className="text-xs"
                    >
                      Mark Read
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
