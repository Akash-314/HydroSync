import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, Briefcase, Building2, Clock, ArrowRight } from 'lucide-react';
import { getLearnerPortalData } from '@/lib/supabase/services/learner-portal';
import { ContentEmptyState } from '@/components/shared/content-empty-state';

export const metadata: Metadata = {
  title: 'My Programs | Learner Portal',
};

export const dynamic = 'force-dynamic';

export default async function PortalProgramsPage() {
  const data = await getLearnerPortalData();
  const activeCount = data.enrollments.filter((e) => e.status === 'active').length;

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-theme-divider">
          <div>
            <h2 className="text-xl font-bold font-heading text-theme-heading">
              Enrolled Programs &amp; Cohorts
            </h2>
            <p className="text-xs text-theme-muted mt-0.5">
              {activeCount} active · {data.enrollments.length} total assignments
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <Link href="/courses" className="text-theme-link hover:underline font-medium">
              Courses Catalog →
            </Link>
            <Link href="/internships" className="text-theme-link hover:underline font-medium">
              Internships →
            </Link>
          </div>
        </div>

        {data.enrollments.length === 0 ? (
          <ContentEmptyState
            eyebrow="Enrolled Programs"
            title="No Program Enrollments Yet"
            description="Only administrator-approved enrollments appear here. Applying for an internship or submitting an enquiry does not automatically create an enrollment."
            ctaLabel="Explore Courses"
            ctaHref="/courses"
          />
        ) : (
          <div className="space-y-3">
            {data.enrollments.map((enr) => {
              const Icon =
                enr.program_type === 'internship'
                  ? Briefcase
                  : enr.program_type === 'institutional_program'
                    ? Building2
                    : BookOpen;

              return (
                <div
                  key={enr.id}
                  className="p-4 rounded-xl border border-theme-border bg-theme-bg flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-theme-link/10 text-theme-link text-[10px] font-mono uppercase">
                        <Icon className="h-3 w-3" />
                        {enr.program_type.replace('_', ' ')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                          enr.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : enr.status === 'completed'
                              ? 'bg-blue-500/10 text-blue-500'
                              : 'bg-zinc-500/10 text-zinc-400'
                        }`}
                      >
                        {enr.status}
                      </span>
                    </div>

                    <p className="font-bold text-theme-heading text-sm sm:text-base">
                      {enr.program?.title || 'Program Assignment'}
                    </p>

                    {(enr.batch?.batch_name || enr.program?.duration || enr.program?.mode) && (
                      <p className="text-xs text-theme-muted">
                        {[
                          enr.batch?.batch_name && `Batch: ${enr.batch.batch_name}`,
                          enr.program?.duration,
                          enr.program?.mode,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}

                    {enr.notes && (
                      <p className="text-xs text-theme-muted italic">{enr.notes}</p>
                    )}
                  </div>

                  {enr.status === 'active' && (
                    <Link
                      href={
                        enr.program_type === 'internship'
                          ? '/portal/recorded-lectures'
                          : '/portal/live-classes'
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-theme-link hover:underline shrink-0"
                    >
                      <span>
                        {enr.program_type === 'internship' ? 'Open Lectures' : 'View Live Classes'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Enrollment Status History */}
      {data.history.length > 0 && (
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-theme-divider">
            <Clock className="h-4 w-4 text-theme-link" />
            <h3 className="text-lg font-bold font-heading text-theme-heading">
              Enrollment History
            </h3>
          </div>
          <div className="space-y-2 text-xs">
            {data.history.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-theme-divider/50 last:border-0"
              >
                <span className="text-theme-body">
                  Status changed {h.old_status ? `from ${h.old_status} ` : ''}to{' '}
                  <strong className="text-theme-heading uppercase">{h.new_status}</strong>
                  {h.notes ? ` — ${h.notes}` : ''}
                </span>
                <span className="font-mono text-theme-muted">
                  {new Date(h.created_at).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
