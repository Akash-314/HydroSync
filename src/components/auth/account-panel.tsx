'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  User,
  Mail,
  CheckCircle2,
  LogOut,
  BookOpen,
  Briefcase,
  Calendar,
  Shield,
  GraduationCap,
  Clock,
  Video,
  FileText,
  ExternalLink,
  Bell,
  Building2,
} from 'lucide-react';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { LiveSessionCard, type EnrichedLiveSession } from '@/components/shared/live-session-card';
import { NOTIFICATION_SYNC_EVENT, type NotificationItem } from '@/components/shared/notification-bell';
import type {
  AppUserRole,
  EnrollmentRow,
  EnrollmentStatusHistoryRow,
  RecordedLectureRow,
} from '@/lib/supabase/types';

interface EnrichedEnrollment extends EnrollmentRow {
  program: {
    id: string;
    title: string;
    slug: string;
    category?: string | null;
    domain?: string | null;
    duration?: string | null;
    duration_label?: string | null;
    learning_mode?: string | null;
    mode?: string | null;
    audience?: string | null;
  } | null;
  batch?: {
    id: string;
    batch_name: string | null;
    batch_code: string | null;
    start_date: string | null;
    end_date: string | null;
    schedule: string | null;
    learning_mode: string | null;
  } | null;
}

export function AccountPanel({
  user,
  canAccessManagement,
  isInstructor,
  justVerified,
}: {
  user: {
    id: string;
    email: string;
    fullName: string;
    emailConfirmed: boolean;
    role: AppUserRole;
  };
  canAccessManagement: boolean;
  isInstructor: boolean;
  justVerified?: boolean;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);
  const [enrollments, setEnrollments] = React.useState<EnrichedEnrollment[]>([]);
  const [history, setHistory] = React.useState<EnrollmentStatusHistoryRow[]>([]);
  const [internshipLectures, setInternshipLectures] = React.useState<
    (RecordedLectureRow & { program_title?: string | null; batch_name?: string | null })[]
  >([]);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = React.useState(0);
  const [liveSessions, setLiveSessions] = React.useState<EnrichedLiveSession[]>([]);
  const [loadingEnrollments, setLoadingEnrollments] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/learner/enrollments', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      fetch('/api/learner/internship-lectures', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      fetch('/api/learner/notifications', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      fetch('/api/learner/live-sessions', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
    ])
      .then(([enrData, lecData, notifData, sessData]) => {
        if (!active) return;
        if (enrData?.success) {
          setEnrollments(enrData.enrollments || []);
          setHistory(enrData.history || []);
        }
        if (lecData?.success) {
          setInternshipLectures(lecData.lectures || []);
        }
        if (notifData?.success) {
          setNotifications(notifData.notifications || []);
          setUnreadNotifications(notifData.unreadCount || 0);
        }
        if (sessData?.success) {
          setLiveSessions(sessData.sessions || []);
        }
      })
      .finally(() => {
        if (active) setLoadingEnrollments(false);
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    const syncNotifs = async () => {
      const res = await fetch('/api/learner/notifications', { cache: 'no-store' }).catch(() => null);
      const data = await res?.json().catch(() => null);
      if (data?.success) {
        setNotifications(data.notifications || []);
        setUnreadNotifications(data.unreadCount || 0);
      }
    };
    window.addEventListener(NOTIFICATION_SYNC_EVENT, syncNotifs);
    return () => window.removeEventListener(NOTIFICATION_SYNC_EVENT, syncNotifs);
  }, []);

  const handleMarkNotificationRead = async (recipientId?: string) => {
    const res = await fetch('/api/learner/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(recipientId ? { recipient_id: recipientId } : { mark_all: true }),
    });
    if (res.ok) {
      const now = new Date().toISOString();
      if (recipientId) {
        setNotifications((prev) =>
          prev.map((n) => (n.recipient_id === recipientId ? { ...n, is_read: true, read_at: n.read_at || now } : n))
        );
        setUnreadNotifications((c) => Math.max(0, c - 1));
      } else {
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true, read_at: n.read_at || now })));
        setUnreadNotifications(0);
      }
      window.dispatchEvent(new CustomEvent(NOTIFICATION_SYNC_EVENT));
    }
  };

  const handleDownloadLectureNote = async (lectureId: string) => {
    const res = await fetch(
      `/api/learner/internship-lectures?resourceFor=${encodeURIComponent(lectureId)}`,
      { cache: 'no-store' }
    );
    const data = await res.json();
    if (res.ok && data.success && data.signedUrl) {
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/');
      router.refresh();
    } catch {
      window.location.href = '/';
    }
  };

  const activeCount = enrollments.filter((e) => e.status === 'active').length;

  const getStatusBadgeStyle = (status: EnrollmentRow['status']) => {
    switch (status) {
      case 'active':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25';
      case 'completed':
        return 'bg-theme-link/15 text-theme-link border-theme-link/30';
      case 'inactive':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25';
      case 'withdrawn':
        return 'bg-theme-error/10 text-theme-error border-theme-error/25';
    }
  };

  return (
    <section className="py-16 sm:py-20">
      <Container className="max-w-5xl space-y-8">
        {justVerified && (
          <div className="ds-alert-success flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>Your email address has been confirmed and your learner account is active.</span>
          </div>
        )}

        {/* Identity Card */}
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-theme-bg text-theme-link border border-theme-border">
              <User className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold font-heading text-theme-heading">
                  {user.fullName}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold uppercase bg-theme-link/10 text-theme-link">
                  {user.role}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-theme-muted">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  <span>{user.email}</span>
                </span>
                {user.emailConfirmed && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Verified</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {canAccessManagement && (
              <Button href="/admin" variant="primary" size="sm" className="gap-1.5">
                <Shield className="h-4 w-4" />
                <span>Management Portal</span>
              </Button>
            )}
            {isInstructor && (
              <Button href="/instructor" variant="secondary" size="sm" className="gap-1.5">
                <GraduationCap className="h-4 w-4" />
                <span>Instructor Workspace</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              disabled={signingOut}
              className="gap-1.5"
            >
              <LogOut className="h-4 w-4" />
              <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </Button>
          </div>
        </div>

        {/* Lightweight Learner Portal: Enrolled Programs */}
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-theme-divider">
            <div>
              <span className="ds-meta font-semibold text-theme-link">Learner Portal</span>
              <h2 className="text-xl font-bold font-heading text-theme-heading mt-0.5">
                My Enrolled Programs ({enrollments.length})
              </h2>
            </div>
            <span className="text-xs font-mono text-theme-muted">
              Active Enrollments: {activeCount}
            </span>
          </div>

          {loadingEnrollments ? (
            <p className="text-sm text-theme-muted py-4">Loading your enrollments...</p>
          ) : enrollments.length === 0 ? (
            <div className="rounded-xl border border-theme-border bg-theme-bg p-6 space-y-3">
              <p className="text-sm font-semibold text-theme-heading">
                No Active Program Enrollments Yet
              </p>
              <p className="text-xs text-theme-muted leading-relaxed">
                Submitted internship applications or course enquiries are reviewed by our academic team first and do not grant enrollment automatically. Once approved, your active courses, internship cohorts, or institutional programs will appear here.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button href="/courses" variant="primary" size="sm">
                  Browse Courses
                </Button>
                <Button href="/internships" variant="outline" size="sm">
                  Explore Internships
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {enrollments.map((enr) => {
                const targetHref =
                  enr.program_type === 'course' && enr.program?.slug
                    ? `/courses/${enr.program.slug}`
                    : enr.program_type === 'internship'
                      ? '/internships'
                      : enr.program?.audience === 'college'
                        ? '/for-colleges'
                        : '/for-schools';

                return (
                  <div
                    key={enr.id}
                    className="rounded-xl border border-theme-border bg-theme-bg p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-theme-link">
                          {enr.program_type.replace('_', ' ')}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold capitalize ${getStatusBadgeStyle(enr.status)}`}
                        >
                          {enr.status}
                        </span>
                      </div>
                      <h3 className="text-base font-bold font-heading text-theme-heading">
                        {enr.program?.title || 'Enrolled Program'}
                      </h3>
                      {(enr.program?.learning_mode || enr.program?.mode || enr.program?.duration_label || enr.program?.duration) && (
                        <p className="text-xs text-theme-muted">
                          {[enr.program?.learning_mode || enr.program?.mode, enr.program?.duration_label || enr.program?.duration]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      {enr.batch && (enr.batch.batch_name || enr.batch.schedule || enr.batch.start_date) && (
                        <p className="text-xs text-theme-link font-mono">
                          {[
                            enr.batch.batch_name ? `Batch: ${enr.batch.batch_name}` : null,
                            enr.batch.start_date ? `Starts ${enr.batch.start_date}` : null,
                            enr.batch.schedule,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      {enr.institution_name && (
                        <p className="text-xs text-theme-body inline-flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-theme-link" />
                          <span>Institution: {enr.institution_name}</span>
                        </p>
                      )}
                      <p className="text-[11px] font-mono text-theme-muted">
                        Enrolled: {new Date(enr.enrolled_at).toLocaleDateString('en-IN')}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-theme-divider flex items-center justify-between">
                      <Link
                        href={targetHref}
                        className="text-xs font-semibold text-theme-link hover:underline"
                      >
                        View Program Overview →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {history.length > 0 && (
            <div className="pt-4 border-t border-theme-divider space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-theme-heading">
                <Clock className="h-3.5 w-3.5 text-theme-link" />
                <span>Recent Enrollment Updates</span>
              </div>
              <div className="space-y-1.5">
                {history.slice(0, 5).map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs text-theme-muted py-1.5 px-3 rounded-lg bg-theme-bg"
                  >
                    <span>
                      Status {h.old_status ? `${h.old_status} → ` : 'set to '}
                      <strong className="text-theme-heading capitalize">{h.new_status}</strong>
                      {h.notes ? ` · ${h.notes}` : ''}
                    </span>
                    <span className="font-mono text-[11px]">
                      {new Date(h.created_at).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Learner Notification Center (Scoped to Active Enrolled Programs/Events) */}
        <div
          id="notifications"
          className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-4 scroll-mt-24"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-theme-divider">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-theme-link" />
              <h2 className="text-xl font-bold font-heading text-theme-heading">
                Notification History ({unreadNotifications} Unread)
              </h2>
            </div>
            {unreadNotifications > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleMarkNotificationRead()}
                className="text-xs"
              >
                Mark All Read
              </Button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="text-sm text-theme-muted py-2">
              No notifications yet. Schedule notices and program updates for your active enrollments will appear here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => {
                const displayType = (n.notification_type || n.category || 'program_update').replaceAll('_', ' ');
                const targetHref = n.action_url || n.target_route || '#live-sessions';
                return (
                  <div
                    key={n.recipient_id}
                    className={`p-4 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      n.is_read
                        ? 'border-theme-border bg-theme-bg opacity-85'
                        : 'border-theme-link/40 bg-theme-link/5'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-theme-surface border border-theme-border font-mono uppercase text-[10px] text-theme-link">
                          {displayType}
                        </span>
                        <span className="font-mono text-[10px] text-theme-muted">
                          {new Date(n.created_at).toLocaleString('en-IN')}
                        </span>
                        {n.read_at && (
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                            Read
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-theme-heading text-sm">{n.title}</p>
                      <p className="text-theme-body">{n.message}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={targetHref}
                        onClick={() => {
                          if (!n.is_read) handleMarkNotificationRead(n.recipient_id);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-elevated text-theme-link font-medium transition-colors"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </Link>
                      {!n.is_read && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleMarkNotificationRead(n.recipient_id)}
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

        {/* Active Institutional Special Events & Enrolled Live Sessions */}
        {liveSessions.length > 0 && (
          <div
            id="live-sessions"
            className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-4 scroll-mt-24"
          >
            <div className="pb-3 border-b border-theme-divider">
              <span className="ds-meta font-semibold text-theme-link">Scheduled Sessions</span>
              <h2 className="text-xl font-bold font-heading text-theme-heading mt-0.5">
                Live Sessions &amp; Institutional Special Events ({liveSessions.length})
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {liveSessions.map((sess) => (
                <LiveSessionCard key={sess.id} session={sess} isAuthorizedViewer={true} />
              ))}
            </div>
          </div>
        )}

        {/* Active Intern Recorded Lectures (Strictly visible ONLY when active intern has accessible recordings) */}
        {internshipLectures.length > 0 && (
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-theme-divider">
              <div>
                <span className="ds-meta font-semibold text-theme-link">Active Internship Track</span>
                <h2 className="text-xl font-bold font-heading text-theme-heading mt-0.5">
                  Internship Recorded Lectures ({internshipLectures.length})
                </h2>
              </div>
              <span className="text-xs font-mono text-theme-muted">Enrolled Intern Access Only</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {internshipLectures.map((lec) => (
                <div
                  key={lec.id}
                  className="rounded-xl border border-theme-border bg-theme-bg p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {lec.thumbnail_url && (
                      <div className="aspect-video rounded-lg overflow-hidden border border-theme-border bg-theme-surface">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={lec.thumbnail_url}
                          alt={lec.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-theme-link/10 text-theme-link font-semibold">
                        Module {lec.module_number || 1}
                      </span>
                      {lec.program_title && (
                        <span className="text-theme-muted">{lec.program_title}</span>
                      )}
                      {lec.batch_name && (
                        <span className="text-theme-muted">&bull; {lec.batch_name}</span>
                      )}
                    </div>
                    <h3 className="text-base font-bold font-heading text-theme-heading">
                      {lec.title}
                    </h3>
                    {lec.description && (
                      <p className="text-xs text-theme-muted leading-relaxed">{lec.description}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-theme-divider flex flex-wrap items-center gap-2">
                    {lec.video_url && (
                      <a href={lec.video_url} target="_blank" rel="noopener noreferrer">
                        <Button type="button" size="sm" className="gap-1.5 text-xs">
                          <Video className="h-3.5 w-3.5" />
                          <span>Watch Recording</span>
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </a>
                    )}
                    {lec.resource_path && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownloadLectureNote(lec.id)}
                        className="gap-1.5 text-xs"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>{lec.resource_title || 'Download Notes / PDF'}</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Catalog Quick Links */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            href="/courses"
            className="rounded-2xl border border-theme-border bg-theme-surface p-6 hover:border-theme-link transition-colors space-y-2"
          >
            <BookOpen className="h-5 w-5 text-theme-link" />
            <h2 className="text-base font-bold font-heading text-theme-heading">
              Technical Courses
            </h2>
            <p className="text-xs text-theme-muted leading-relaxed">
              Browse embedded systems, FreeRTOS, IoT, and Edge AI cohorts.
            </p>
          </Link>

          <Link
            href="/internships"
            className="rounded-2xl border border-theme-border bg-theme-surface p-6 hover:border-theme-link transition-colors space-y-2"
          >
            <Briefcase className="h-5 w-5 text-theme-link" />
            <h2 className="text-base font-bold font-heading text-theme-heading">
              Internship Programs
            </h2>
            <p className="text-xs text-theme-muted leading-relaxed">
              Explore seasonal engineering tracks and submit applications.
            </p>
          </Link>

          <Link
            href="/events"
            className="rounded-2xl border border-theme-border bg-theme-surface p-6 hover:border-theme-link transition-colors space-y-2"
          >
            <Calendar className="h-5 w-5 text-theme-link" />
            <h2 className="text-base font-bold font-heading text-theme-heading">
              Workshops &amp; Events
            </h2>
            <p className="text-xs text-theme-muted leading-relaxed">
              View upcoming hardware buildathons, webinars, and masterclasses.
            </p>
          </Link>
        </div>
      </Container>
    </section>
  );
}
