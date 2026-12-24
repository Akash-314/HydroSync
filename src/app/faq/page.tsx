import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { getPageContentMap, getPublishedFaqs } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description:
    'Verified answers regarding training programs, internships, workshops, and academic partnerships at HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function FaqPage() {
  const [pageMap, res] = await Promise.all([
    getPageContentMap('faq'),
    getPublishedFaqs(),
  ]);

  const hero = pageMap['hero'];
  const faqs = res.data || [];

  return (
    <div>
      <PageHero
        eyebrow="Knowledge Base"
        title={hero?.title || 'Frequently Asked Questions'}
        subtitle={
          hero?.subtitle ||
          'Verified operational answers regarding courses, internships, and institutional collaborations.'
        }
        breadcrumbs={[{ label: 'FAQ' }]}
      />

      <section className="py-16 md:py-24">
        <Container className="max-w-4xl">
          {faqs.length === 0 ? (
            <ContentEmptyState
              eyebrow="FAQ Directory"
              title="No FAQs Published Yet"
              description="Questions and answers managed by our academic and operations team will appear here once published."
              ctaLabel="Ask Us Directly"
              ctaHref="/contact"
            />
          ) : (
            <div className="space-y-4">
              {faqs.map((faq) => (
                <div
                  key={faq.id}
                  className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-2"
                >
                  {faq.category && (
                    <span className="inline-block text-[11px] font-mono uppercase tracking-wider text-theme-link">
                      {faq.category}
                    </span>
                  )}
                  <h2 className="text-base sm:text-lg font-bold font-heading text-theme-heading">
                    {faq.question}
                  </h2>
                  <p className="text-sm text-theme-muted leading-relaxed whitespace-pre-line">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
