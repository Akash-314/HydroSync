import type { Metadata } from 'next';
import { getLearnerPortalData } from '@/lib/supabase/services/learner-portal';
import { PortalLecturesClient } from '@/components/portal/portal-lectures-client';

export const metadata: Metadata = {
  title: 'Recorded Lectures | Learner Portal',
};

export const dynamic = 'force-dynamic';

export default async function PortalRecordedLecturesPage() {
  const data = await getLearnerPortalData();
  const hasActiveInternship = data.enrollments.some(
    (e) => e.program_type === 'internship' && e.status === 'active'
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold font-heading text-theme-heading">
          Internship Recorded Lectures &amp; Notes
        </h2>
        <p className="text-xs sm:text-sm text-theme-muted mt-0.5">
          Available strictly to actively enrolled interns for their assigned program and batch.
        </p>
      </div>

      <PortalLecturesClient
        lectures={data.recordedLectures}
        hasActiveInternship={hasActiveInternship}
      />
    </div>
  );
}
