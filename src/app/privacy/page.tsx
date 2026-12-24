import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { getPageContentMap } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Official data privacy declaration for HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function PrivacyPage() {
  const pageMap = await getPageContentMap('privacy');
  const hero = pageMap['hero'];
  const customSections = Object.values(pageMap).filter((s) => s.section_key !== 'hero');

  return (
    <div>
      <PageHero
        eyebrow="Compliance & Governance"
        title={hero?.title || 'Privacy Policy'}
        subtitle={
          hero?.subtitle ||
          'How HydroSync Innovations LLP collects, stores, and protects personal and institutional information.'
        }
        breadcrumbs={[{ label: 'Privacy Policy' }]}
      />

      <section className="py-16 md:py-20">
        <Container className="max-w-3xl text-theme-body text-sm leading-relaxed space-y-6">
          {customSections.length > 0 ? (
            customSections.map((sec) => (
              <div key={sec.id} className="space-y-2">
                {sec.title && (
                  <h2 className="text-xl font-bold font-heading text-theme-heading">{sec.title}</h2>
                )}
                {sec.content && <p className="whitespace-pre-line">{sec.content}</p>}
              </div>
            ))
          ) : (
            <>
              <div>
                <h2 className="text-xl font-bold font-heading text-theme-heading mb-2">1. Information We Collect</h2>
                <p>
                  When you submit enquiries, apply for internships, register for courses, or subscribe to our newsletter, we collect personal information such as your full name, email address, phone number, college/organization affiliation, and graduation year.
                </p>
              </div>
              <div>
                <h2 className="text-xl font-bold font-heading text-theme-heading mb-2">2. Use of Information</h2>
                <p>
                  Your information is utilized solely to process admissions, deliver hardware kits, issue course certificates, respond to corporate enquiries, and share relevant technical updates. We do not sell or rent user data to third-party marketing entities.
                </p>
              </div>
              <div>
                <h2 className="text-xl font-bold font-heading text-theme-heading mb-2">3. Data Security &amp; Retention</h2>
                <p>
                  All data transmitted through our web portal is encrypted in transit using industry-standard Transport Layer Security (TLS). Data is retained only for the duration necessary to satisfy educational accreditation and legal obligations.
                </p>
              </div>
              <div>
                <h2 className="text-xl font-bold font-heading text-theme-heading mb-2">4. Contact Privacy Grievances</h2>
                <p>
                  For privacy-related inquiries or data deletion requests, contact our Compliance Officer at{' '}
                  <a href="mailto:hydrosyncinnovations@zohomail.in" className="text-brand-secondary hover:underline">
                    hydrosyncinnovations@zohomail.in
                  </a>.
                </p>
              </div>
            </>
          )}
        </Container>
      </section>
    </div>
  );
}
