import type { Metadata } from 'next';
import Link from 'next/link';
import { GraduationCap, Video, Film, Bell, ArrowRight } from 'lucide-react';
import { getLearnerPortalData } from '@/lib/supabase/services/learner-portal';
import { LiveSessionCard } from '@/components/shared/live-session-card';
import { ContentEmptyState } from '@/components/shared/content-empty-state';

export const metadata: Metadata = {
  title: 'Learner Portal | Overview',
};

export const dynamic = 'force-dynamic';

export default async function PortalOverviewPage() {
  const data = await getLearnerPortalData();
  const activePrograms = data.enrollments.filter((e) => e.status === 'active');
  const upcomingSessions = data.liveSessions
    .filter((s) => s.session_status !== 'cancelled' && s.session_status !== 'completed')
    .slice(0, 2);

  return (
    <div className="space-y-8">
      {/* Real Database Counts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/portal/programs"
          className="rounded-xl border border-theme-border bg-theme-surface p-5 card-interactive"
        >
          <div className="flex items-center justify-between text-theme-link">
            <GraduationCap className="h-5 w-5" />
            <ArrowRight className="h-4 w-4 text-theme-muted link-nudge-icon" />
          </div>
          <p className="text-2xl font-bold font-heading tabular-nums text-theme-heading mt-3">
            {activePrograms.length}
          </p>
          <p className="text-xs text-theme-muted mt-0.5">Active Enrolled Programs</p>
        </Link>

        <Link
          href="/portal/live-classes"
          className="rounded-xl border border-theme-border bg-theme-surface p-5 card-interactive"
        >
          <div className="flex items-center justify-between text-theme-link">
            <Video className="h-5 w-5" />
            <ArrowRight className="h-4 w-4 text-theme-muted link-nudge-icon" />
          </div>
          <p className="text-2xl font-bold font-heading tabular-nums text-theme-heading mt-3">
            {upcomingSessions.length}
          </p>
          <p className="text-xs text-theme-muted mt-0.5">Upcoming Live Classes</p>
        </Link>

        <Link
          href="/portal/recorded-lectures"
          className="rounded-xl border border-theme-border bg-theme-surface p-5 card-interactive"
        >
          <div className="flex items-center justify-between text-theme-link">
            <Film className="h-5 w-5" />
            <ArrowRight className="h-4 w-4 text-theme-muted link-nudge-icon" />
          </div>
          <p className="text-2xl font-bold font-heading tabular-nums text-theme-heading mt-3">
            {data.recordedLectures.length}
          </p>
          <p className="text-xs text-theme-muted mt-0.5">Internship Lectures</p>
        </Link>

        <Link
          href="/portal/notifications"
          className="rounded-xl border border-theme-border bg-theme-surface p-5 card-interactive"
        >
          <div className="flex items-center justify-between text-theme-link">
            <Bell className="h-5 w-5" />
            <ArrowRight className="h-4 w-4 text-theme-muted link-nudge-icon" />
          </div>
          <p className="text-2xl font-bold font-heading tabular-nums text-theme-heading mt-3">
            {data.unreadNotifications}
          </p>
          <p className="text-xs text-theme-muted mt-0.5">Unread Notifications</p>
        </Link>
      </div>

      {/* Upcoming Authorized Live Sessions or Empty State */}
      {upcomingSessions.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold font-heading text-theme-heading">
              Next Authorized Live Sessions
            </h2>
            <Link
              href="/portal/live-classes"
              className="text-xs font-semibold text-theme-link hover:underline"
            >
              View All Live Classes →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {upcomingSessions.map((sess) => (
              <LiveSessionCard key={sess.id} session={sess} isAuthorizedViewer={true} />
            ))}
          </div>
        </div>
      ) : data.enrollments.length === 0 ? (
        <ContentEmptyState
          eyebrow="Participant Access"
          title="No Program Enrollments Assigned Yet"
          description="Submitted course or internship applications remain pending until approved by HydroSync administrators. Browse open programs to apply or enquire."
          ctaLabel="Browse Courses & Training"
          ctaHref="/courses"
        />
      ) : null}
    </div>
  );
}
