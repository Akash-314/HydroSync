import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { ApplyForm } from '@/components/forms/apply-form';
import {
  getPublishedCourses,
  getActiveInternshipPrograms,
  getOpenEvents,
} from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Apply & Enquire',
  description:
    'Submit an application or enquiry for HydroSync Innovations LLP technical internships, courses, or workshops.',
};

export const dynamic = 'force-dynamic';

export default async function ApplyPage() {
  const [coursesRes, internshipsRes, eventsRes] = await Promise.all([
    getPublishedCourses(),
    getActiveInternshipPrograms(),
    getOpenEvents(),
  ]);

  return (
    <div>
      <PageHero
        eyebrow="Admissions & Applications"
        title="Apply for Programs"
        subtitle="Submit your internship application, course enquiry, or event registration directly to our team."
        breadcrumbs={[{ label: 'Apply' }]}
      />

      <section className="py-16 md:py-24">
        <Container className="max-w-3xl">
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-8 sm:p-10 shadow-sm">
            <ApplyForm
              courses={coursesRes.data || []}
              internships={internshipsRes.data || []}
              events={eventsRes.data || []}
            />
          </div>
        </Container>
      </section>
    </div>
  );
}
