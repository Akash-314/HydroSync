import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { getPageContentMap, getPublishedTestimonials } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Testimonials',
  description:
    'Verified feedback from participants, students, and partner institutions at HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function TestimonialsPage() {
  const [pageMap, res] = await Promise.all([
    getPageContentMap('testimonials'),
    getPublishedTestimonials(false),
  ]);

  const hero = pageMap['hero'];
  const items = res.data || [];

  return (
    <div>
      <PageHero
        eyebrow="Verified Feedback"
        title={hero?.title || 'Testimonials'}
        subtitle={
          hero?.subtitle ||
          'Authorized reviews from students, workshop attendees, and institutional collaborators.'
        }
        breadcrumbs={[{ label: 'Testimonials' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          {items.length === 0 ? (
            <ContentEmptyState
              eyebrow="Reviews Directory"
              title="No Approved Testimonials Yet"
              description="Only authorized, verified participant and partner feedback is displayed here."
              ctaLabel="Explore Courses"
              ctaHref="/courses"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-theme-border bg-theme-surface p-6 flex flex-col justify-between gap-4"
                >
                  <p className="text-sm text-theme-body leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  <div className="flex items-center gap-3 pt-3 border-t border-theme-border">
                    {t.avatar_url && (
                      <img
                        src={t.avatar_url}
                        alt={t.author_name}
                        className="h-10 w-10 rounded-full object-cover border border-theme-border"
                      />
                    )}
                    <div>
                      <span className="block text-sm font-bold text-theme-heading">{t.author_name}</span>
                      {(t.author_title || t.organization) && (
                        <span className="block text-xs text-theme-muted">
                          {[t.author_title, t.organization].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
