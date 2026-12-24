import type { Metadata } from 'next';
import { ExternalLink } from 'lucide-react';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { getPageContentMap, getActivePartners } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Partners',
  description:
    'Published institutional, academic, and industry collaborators of HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function PartnersPage() {
  const [pageMap, res] = await Promise.all([
    getPageContentMap('partners'),
    getActivePartners(),
  ]);

  const hero = pageMap['hero'];
  const partners = res.data || [];

  return (
    <div>
      <PageHero
        eyebrow="Collaborations"
        title={hero?.title || 'Partners & Alliances'}
        subtitle={
          hero?.subtitle ||
          'Verified schools, colleges, and technology organizations collaborating with HydroSync Innovations LLP.'
        }
        breadcrumbs={[{ label: 'Partners' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          {partners.length === 0 ? (
            <ContentEmptyState
              eyebrow="Partner Directory"
              title="No Partner Organizations Listed Yet"
              description="Approved institutional MoUs and industry partner profiles will appear here once published."
              ctaLabel="Explore Institutional Collaborations"
              ctaHref="/for-colleges"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {partners.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-theme-border bg-theme-surface p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {p.logo_url && (
                      <div className="h-14 flex items-center">
                        <img
                          src={p.logo_url}
                          alt={p.name}
                          className="max-h-12 w-auto object-contain"
                        />
                      </div>
                    )}
                    {p.partner_type && (
                      <span className="inline-block text-[11px] font-mono uppercase tracking-wider text-theme-link">
                        {p.partner_type}
                      </span>
                    )}
                    <h2 className="text-lg font-bold font-heading text-theme-heading">{p.name}</h2>
                    {p.description && (
                      <p className="text-xs text-theme-muted leading-relaxed">{p.description}</p>
                    )}
                  </div>

                  {p.website && (
                    <a
                      href={p.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-theme-link hover:underline pt-2 border-t border-theme-border"
                    >
                      Visit Partner <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
