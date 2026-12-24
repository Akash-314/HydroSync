import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { InstitutionalProgramCards } from '@/components/public/institutional-program-cards';
import { LiveSessionCard, type EnrichedLiveSession } from '@/components/shared/live-session-card';
import {
  getPageContentMap,
  getPublishedInstitutionalPrograms,
  getPublicLiveSessionSummaries,
} from '@/lib/supabase/services/catalog';
import { verifyPublicUserSession } from '@/lib/supabase/auth-guard';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { getAuthorizedLearnerLiveSessions } from '@/lib/supabase/services/learner-portal';

export const metadata: Metadata = {
  title: 'Programs for Colleges',
  description:
    'Institutional MoUs, engineering workshops, guest lectures, and lab programs for colleges and universities.',
};

export const dynamic = 'force-dynamic';

export default async function ForCollegesPage() {
  const [pageMap, programs, specialEvents, userSession] = await Promise.all([
    getPageContentMap('for-colleges'),
    getPublishedInstitutionalPrograms('college'),
    getPublicLiveSessionSummaries({ sessionCategories: ['college_special_event'] }),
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
        eyebrow="University & College Alliances"
        title={hero?.title || 'For Colleges'}
        subtitle={
          hero?.subtitle ||
          'Academic MoUs, technical workshops, faculty sessions, and internship cohorts for engineering institutions.'
        }
        breadcrumbs={[{ label: 'For Colleges' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container className="space-y-12">
          {programs.length === 0 ? (
            <ContentEmptyState
              eyebrow="Institutional Programs"
              title="College Programs Directory Ready"
              description="Published college MoUs, faculty sessions, and campus workshops will appear here once added. Contact us to initiate an institutional conversation."
              ctaLabel="Submit College Enquiry"
              ctaHref="/contact"
            />
          ) : (
            <InstitutionalProgramCards programs={programs} />
          )}

          {specialEvents.length > 0 && (
            <div className="space-y-5">
              <div>
                <span className="ds-meta font-semibold text-theme-link">Campus Special Sessions</span>
                <h2 className="text-2xl font-bold font-heading text-theme-heading mt-1">
                  Published College Special Events
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {specialEvents.map((ev) => {
                  const authSess = authorizedMap.get(ev.id);
                  return (
                    <LiveSessionCard
                      key={ev.id}
                      session={authSess || ev}
                      isAuthorizedViewer={Boolean(authSess)}
                    />
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-theme-border bg-theme-surface p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h3 className="text-lg font-bold font-heading text-theme-heading">
                Initiate a College Collaboration
              </h3>
              <p className="text-sm text-theme-muted mt-1">
                Reach out to schedule guest lectures, campus workshops, or an academic MoU review.
              </p>
            </div>
            <Link href="/contact" className="shrink-0">
              <Button>Send College Enquiry</Button>
            </Link>
          </div>
        </Container>
      </section>
    </div>
  );
}
