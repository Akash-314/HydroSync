import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { LiveSessionCard, type EnrichedLiveSession } from '@/components/shared/live-session-card';
import { getPageContentMap, getPublicLiveSessionSummaries } from '@/lib/supabase/services/catalog';
import { verifyPublicUserSession } from '@/lib/supabase/auth-guard';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { getAuthorizedLearnerLiveSessions } from '@/lib/supabase/services/learner-portal';

export const metadata: Metadata = {
  title: 'Live Classes',
  description:
    'Live interactive technical sessions, workshops, and academic schedules from HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function LiveClassesPage() {
  const [pageMap, publicSessions, userSession] = await Promise.all([
    getPageContentMap('live-classes'),
    getPublicLiveSessionSummaries(),
    verifyPublicUserSession(),
  ]);

  const authorizedMap = new Map<string, EnrichedLiveSession>();
  if (userSession.authenticated && userSession.user) {
    const supabase = await createAdminServerClient();
    const authorized = await getAuthorizedLearnerLiveSessions(supabase, userSession.user.id);
    for (const s of authorized) {
      authorizedMap.set(s.id, s);
    }
  }

  const hero = pageMap['hero'];

  return (
    <div>
      <PageHero
        eyebrow="Interactive Sessions"
        title={hero?.title || 'Live Classes & Special Events'}
        subtitle={
          hero?.subtitle ||
          'Scheduled live technical classes and institutional special events. Sign in as an active enrolled participant to join via Zoom.'
        }
        breadcrumbs={[{ label: 'Live Classes' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          {publicSessions.length === 0 ? (
            <ContentEmptyState
              eyebrow="Live Class Schedule"
              title="Enrolled Live Sessions in Your Portal"
              description="Active training classes and institutional special events with protected Zoom join credentials are visible inside your Learner Portal after enrollment."
              ctaLabel="Open Learner Portal"
              ctaHref="/portal/live-classes"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {publicSessions.map((sess) => {
                const authSess = authorizedMap.get(sess.id);
                return (
                  <LiveSessionCard
                    key={sess.id}
                    session={authSess || sess}
                    isAuthorizedViewer={Boolean(authSess)}
                  />
                );
              })}
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
