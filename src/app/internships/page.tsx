import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { InternshipsDirectory } from '@/components/public/internships-directory';
import {
  getPageContentMap,
  getPublishedInternshipCycles,
  getActiveInternshipPrograms,
  getInternshipBatches,
  getInternshipFormFields,
  getPublishedFaqs,
} from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Engineering Internships',
  description:
    'Applied technical internship programs in Embedded Systems, IoT, Edge AI, Robotics, and Python at HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function InternshipsPage() {
  const [pageMap, cycles, programsRes, batches, formFields, faqsRes] = await Promise.all([
    getPageContentMap('internships'),
    getPublishedInternshipCycles(),
    getActiveInternshipPrograms(),
    getInternshipBatches(),
    getInternshipFormFields(),
    getPublishedFaqs(),
  ]);

  const hero = pageMap['hero'];
  const internshipFaqs = (faqsRes.data || []).filter(
    (f) => !f.category || f.category.toLowerCase().includes('intern')
  );

  return (
    <div>
      <PageHero
        eyebrow="Applied Engineering Training"
        title={hero?.title || 'Technical Internships'}
        subtitle={
          hero?.subtitle ||
          'Structured seasonal internship cycles and hardware mentorship tracks published by HydroSync Innovations LLP.'
        }
        breadcrumbs={[{ label: 'Internships' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          <InternshipsDirectory
            cycles={cycles}
            programs={programsRes.data || []}
            batches={batches}
            formFields={formFields}
            faqs={internshipFaqs}
          />
        </Container>
      </section>
    </div>
  );
}
