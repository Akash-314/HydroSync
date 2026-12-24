import type { Metadata } from 'next';
import { getLearnerPortalData } from '@/lib/supabase/services/learner-portal';
import { LiveSessionCard } from '@/components/shared/live-session-card';
import { ContentEmptyState } from '@/components/shared/content-empty-state';

export const metadata: Metadata = {
  title: 'Live Classes | Learner Portal',
};

export const dynamic = 'force-dynamic';

export default async function PortalLiveClassesPage() {
  const data = await getLearnerPortalData();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold font-heading text-theme-heading">
            Authorized Live Classes &amp; Institutional Special Events
          </h2>
          <p className="text-xs sm:text-sm text-theme-muted mt-0.5">
            Zoom meeting links and passcodes appear strictly for your active enrolled courses and institutional programs.
          </p>
        </div>
      </div>

      {data.liveSessions.length === 0 ? (
        <ContentEmptyState
          eyebrow="Live Schedule"
          title="No Live Classes Scheduled Yet"
          description="When an instructor or manager publishes a live class or special institutional event for your active program, it will appear here with authorized Zoom access."
          ctaLabel="View My Programs"
          ctaHref="/portal/programs"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {data.liveSessions.map((sess) => (
            <LiveSessionCard key={sess.id} session={sess} isAuthorizedViewer={true} />
          ))}
        </div>
      )}
    </div>
  );
}
