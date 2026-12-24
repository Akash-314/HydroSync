'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  GraduationCap,
  Video,
  Film,
  Bell,
  User,
} from 'lucide-react';
import { Container } from '@/components/ui/container';
import { NOTIFICATION_SYNC_EVENT } from '@/components/shared/notification-bell';

const NAV_ITEMS = [
  { href: '/portal', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/portal/programs', label: 'My Programs', icon: GraduationCap },
  { href: '/portal/live-classes', label: 'Live Classes', icon: Video },
  { href: '/portal/recorded-lectures', label: 'Recorded Lectures', icon: Film },
  { href: '/portal/notifications', label: 'Notifications', icon: Bell, showUnread: true },
  { href: '/portal/profile', label: 'Profile', icon: User },
];

export function PortalShell({
  userName,
  userEmail,
  initialUnreadCount = 0,
  children,
}: {
  userName: string;
  userEmail: string;
  initialUnreadCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '/portal';
  const [unreadCount, setUnreadCount] = React.useState(initialUnreadCount);

  React.useEffect(() => {
    setUnreadCount(initialUnreadCount);
  }, [initialUnreadCount]);

  React.useEffect(() => {
    const syncUnread = async () => {
      const res = await fetch('/api/learner/notifications', { cache: 'no-store' }).catch(() => null);
      const data = await res?.json().catch(() => null);
      if (data?.success && typeof data.unreadCount === 'number') {
        setUnreadCount(data.unreadCount);
      }
    };
    window.addEventListener(NOTIFICATION_SYNC_EVENT, syncUnread);
    return () => window.removeEventListener(NOTIFICATION_SYNC_EVENT, syncUnread);
  }, []);

  return (
    <section className="py-10 sm:py-12 lg:py-16">
      <Container className="space-y-8">
        {/* Portal Header */}
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="ds-meta font-semibold text-theme-link uppercase tracking-wider">
              Participant Learning Portal
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold font-heading text-theme-heading mt-1">
              Welcome, {userName}
            </h1>
            <p className="text-xs sm:text-sm text-theme-muted mt-0.5">{userEmail}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/courses"
              className="px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg hover:bg-theme-elevated text-xs font-medium text-theme-heading transition-colors"
            >
              Explore Courses
            </Link>
            <Link
              href="/internships"
              className="px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg hover:bg-theme-elevated text-xs font-medium text-theme-heading transition-colors"
            >
              Internship Cycles
            </Link>
          </div>
        </div>

        {/* Sub-navigation */}
        <nav
          aria-label="Learner Portal Navigation"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {NAV_ITEMS.map((item) => {
            const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-brand-primary text-white border-brand-primary'
                    : 'bg-theme-surface border-theme-border text-theme-body hover:text-theme-heading hover:bg-theme-elevated'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                {item.showUnread && unreadCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                      active
                        ? 'bg-theme-yellow text-[#07152B]'
                        : 'bg-theme-yellow text-[#07152B]'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Active Portal View */}
        <div>{children}</div>
      </Container>
    </section>
  );
}
