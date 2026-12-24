import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { ServicesGrid } from '@/components/public/services-grid';
import { siteConfig } from '@/config/site';
import { getPageContentMap, getPublishedServices } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Engineering Services',
  description:
    'Hardware R&D, embedded firmware engineering, IoT architecture, and academic lab setup services by HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function ServicesPage() {
  const [pageMap, servicesRes] = await Promise.all([
    getPageContentMap('services'),
    getPublishedServices(),
  ]);

  const hero = pageMap['hero'];
  const services = servicesRes.data || [];

  return (
    <div>
      <PageHero
        eyebrow="Engineering & Technical Capabilities"
        title={hero?.title || 'Services & Solutions'}
        subtitle={
          hero?.subtitle ||
          'Hardware R&D, embedded systems consulting, and institutional technical programs.'
        }
        breadcrumbs={[{ label: 'Services' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container className="space-y-12">
          {services.length === 0 ? (
            <ContentEmptyState
              eyebrow="Services Catalog"
              title="Services Directory Ready"
              description="Published engineering services and consulting scopes will appear here once added by an administrator."
              ctaLabel="Discuss a Custom Requirement"
              ctaHref="/contact"
            />
          ) : (
            <ServicesGrid services={services} />
          )}

          {/* Direct Consultation CTA */}
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h3 className="text-lg font-bold font-heading text-theme-heading">
                Need an Engineering Consultation?
              </h3>
              <p className="text-sm text-theme-muted mt-1">
                Reach our team directly via email or the project enquiry form.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link href="/contact">
                <Button>Contact Engineering Team</Button>
              </Link>
              {siteConfig.contact.whatsapp && (
                <a
                  href={`https://wa.me/${siteConfig.contact.whatsapp.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="outline">WhatsApp Support</Button>
                </a>
              )}
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
