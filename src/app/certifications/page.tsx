import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { getPageContentMap, getPublishedCertifications } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Certifications',
  description:
    'Official program completion credentials and recognition standards at HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function CertificationsPage() {
  const [pageMap, certs] = await Promise.all([
    getPageContentMap('certifications'),
    getPublishedCertifications(),
  ]);

  const hero = pageMap['hero'];

  return (
    <div>
      <PageHero
        eyebrow="Credentials & Standards"
        title={hero?.title || 'Certifications'}
        subtitle={
          hero?.subtitle ||
          'Published training certification information and evaluation criteria.'
        }
        breadcrumbs={[{ label: 'Certifications' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          {certs.length === 0 ? (
            <ContentEmptyState
              eyebrow="Credential Standards"
              title="Certification Details Updating"
              description="Official HydroSync credential guidelines and program certificates will appear here once published."
              ctaLabel="Verify with Admissions"
              ctaHref="/contact"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {certs.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4"
                >
                  {c.image_url && (
                    <img
                      src={c.image_url}
                      alt={c.title}
                      className="w-full rounded-xl border border-theme-border object-cover aspect-video"
                    />
                  )}
                  {c.recognition_details && (
                    <span className="inline-block text-xs font-mono text-theme-link">
                      {c.recognition_details}
                    </span>
                  )}
                  <h2 className="text-xl font-bold font-heading text-theme-heading">{c.title}</h2>
                  {c.description && (
                    <p className="text-sm text-theme-muted leading-relaxed whitespace-pre-line">
                      {c.description}
                    </p>
                  )}
                  {c.verification_info && (
                    <p className="text-xs text-theme-body pt-2 border-t border-theme-border">
                      {c.verification_info}
                    </p>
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
