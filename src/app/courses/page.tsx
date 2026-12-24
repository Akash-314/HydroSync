import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { CoursesDirectory } from '@/components/public/courses-directory';
import {
  getPageContentMap,
  getPublishedCourses,
  getCourseBatches,
  getPublishedFaqs,
} from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Technical Courses',
  description:
    'Hands-on training programs in IoT, Embedded Systems, Python, Edge AI, and Robotics offered by HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function CoursesPage() {
  const [pageMap, coursesRes, batches, faqsRes] = await Promise.all([
    getPageContentMap('courses'),
    getPublishedCourses(),
    getCourseBatches(),
    getPublishedFaqs(),
  ]);

  const hero = pageMap['hero'];
  const courseFaqs = (faqsRes.data || []).filter(
    (f) => !f.category || f.category.toLowerCase().includes('course')
  );

  return (
    <div>
      <PageHero
        eyebrow="Technical Training & Cohorts"
        title={hero?.title || 'Courses & Engineering Training'}
        subtitle={
          hero?.subtitle ||
          'Practical, project-oriented technical programs managed by HydroSync Innovations LLP.'
        }
        breadcrumbs={[{ label: 'Courses' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          <CoursesDirectory
            courses={coursesRes.data || []}
            batches={batches}
            faqs={courseFaqs}
          />
        </Container>
      </section>
    </div>
  );
}
