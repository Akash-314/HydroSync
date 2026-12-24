import { redirect } from 'next/navigation';
import Link from 'next/link';
import { GraduationCap, BookOpen, Briefcase, Building2, Users2 } from 'lucide-react';
import { verifyInstructorSession } from '@/lib/supabase/auth-guard';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { LiveSessionScheduler } from '@/components/admin/live-session-scheduler';

export const dynamic = 'force-dynamic';

export default async function InstructorWorkspacePage() {
  const session = await verifyInstructorSession();

  if (!session.authenticated || !session.user) {
    redirect('/access-denied');
  }

  const supabase = await createAdminServerClient();
  const [{ data: assignments }, { data: directBatches }] = await Promise.all([
    supabase
      .from('instructor_assignments')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    session.instructor?.id
      ? supabase
          .from('training_batches')
          .select('id, program_id, batch_name, start_date, schedule_summary, is_open, training_programs(id, title, slug, legacy_course_id)')
          .eq('instructor_id', session.instructor.id)
          .order('start_date', { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  const rows = assignments || [];
  const courseIdsFromAssignments = rows.map((r) => r.course_id).filter(Boolean) as string[];
  const courseIdsFromBatches = (directBatches || [])
    .map((b: any) => b.training_programs?.legacy_course_id)
    .filter(Boolean) as string[];
  const courseIds = Array.from(new Set([...courseIdsFromAssignments, ...courseIdsFromBatches]));
  const internshipIds = rows.map((r) => r.internship_program_id).filter(Boolean) as string[];
  const instIds = rows.map((r) => r.institutional_program_id).filter(Boolean) as string[];

  const [coursesRes, internshipsRes, instProgramsRes, enrollmentsRes, trainingEnrollmentsRes] = await Promise.all([
    courseIds.length > 0
      ? supabase.from('courses').select('id, title, slug, learning_mode, status').in('id', courseIds)
      : Promise.resolve({ data: [] }),
    internshipIds.length > 0
      ? supabase.from('internship_programs').select('id, title, slug, domain, duration, status').in('id', internshipIds)
      : Promise.resolve({ data: [] }),
    instIds.length > 0
      ? supabase.from('institutional_programs').select('id, title, slug, audience, status').in('id', instIds)
      : Promise.resolve({ data: [] }),
    supabase
      .from('enrollments')
      .select('id, user_email, program_type, course_id, internship_program_id, institutional_program_id, status, enrolled_at'),
    supabase
      .from('training_enrollments')
      .select('id, user_email, program_id, batch_id, status, enrolled_at'),
  ]);

  const courses = coursesRes.data || [];
  const internships = internshipsRes.data || [];
  const instPrograms = instProgramsRes.data || [];
  const assignedBatches = (directBatches || []) as any[];
  const legacyParticipants = enrollmentsRes.data || [];
  const trainingParticipants = (trainingEnrollmentsRes.data || []).filter(
    (te) => !legacyParticipants.some((le) => le.user_email === te.user_email && le.program_type === 'course')
  );
  const participants = [
    ...legacyParticipants,
    ...trainingParticipants.map((te) => ({
      id: te.id,
      user_email: te.user_email,
      program_type: 'course' as const,
      course_id: null,
      internship_program_id: null,
      institutional_program_id: null,
      status: te.status,
      enrolled_at: te.enrolled_at,
    })),
  ];

  return (
    <section className="py-14 sm:py-18">
      <Container className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-theme-border">
          <div>
            <span className="ds-meta font-semibold text-theme-link inline-flex items-center gap-1.5">
              <GraduationCap className="h-4 w-4" /> Instructor Workspace
            </span>
            <h1 className="ds-h2 mt-1">
              {session.instructor?.full_name || session.user.email}
            </h1>
            {session.instructor?.specialization && (
              <p className="text-sm text-theme-muted mt-1">{session.instructor.specialization}</p>
            )}
          </div>
          <Button href="/account" variant="outline" size="sm">
            Back to Account
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="ds-card space-y-2">
            <BookOpen className="h-5 w-5 text-theme-link" />
            <h2 className="text-lg font-bold font-heading text-theme-heading">
              Assigned Courses ({courses.length})
            </h2>
            {courses.length === 0 ? (
              <p className="text-xs text-theme-muted">No courses assigned yet.</p>
            ) : (
              <ul className="space-y-2 pt-2 text-xs">
                {courses.map((c) => (
                  <li key={c.id} className="p-2.5 rounded-lg bg-theme-bg border border-theme-border">
                    <Link href={`/courses/${c.slug}`} className="font-semibold text-theme-link hover:underline">
                      {c.title}
                    </Link>
                    <p className="text-theme-muted mt-0.5">{c.learning_mode || 'Scheduled Cohort'}</p>
                  </li>
                ))}
              </ul>
            )}
            {assignedBatches.length > 0 && (
              <div className="pt-2 border-t border-theme-divider space-y-1.5">
                <span className="text-[11px] font-mono uppercase text-theme-muted block">
                  Assigned Course Batches ({assignedBatches.length})
                </span>
                {assignedBatches.map((b) => (
                  <div key={b.id} className="text-xs text-theme-body">
                    <span className="font-semibold text-theme-heading">{b.batch_name || 'Batch'}</span>
                    {b.start_date ? <span className="text-theme-muted"> · {b.start_date}</span> : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ds-card space-y-2">
            <Briefcase className="h-5 w-5 text-theme-link" />
            <h2 className="text-lg font-bold font-heading text-theme-heading">
              Assigned Internships ({internships.length})
            </h2>
            {internships.length === 0 ? (
              <p className="text-xs text-theme-muted">No internships assigned yet.</p>
            ) : (
              <ul className="space-y-2 pt-2 text-xs">
                {internships.map((i) => (
                  <li key={i.id} className="p-2.5 rounded-lg bg-theme-bg border border-theme-border">
                    <span className="font-semibold text-theme-heading block">{i.title}</span>
                    <span className="text-theme-muted">{[i.domain, i.duration].filter(Boolean).join(' · ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="ds-card space-y-2">
            <Building2 className="h-5 w-5 text-theme-link" />
            <h2 className="text-lg font-bold font-heading text-theme-heading">
              Institutional Tracks ({instPrograms.length})
            </h2>
            {instPrograms.length === 0 ? (
              <p className="text-xs text-theme-muted">No institutional programs assigned yet.</p>
            ) : (
              <ul className="space-y-2 pt-2 text-xs">
                {instPrograms.map((p) => (
                  <li key={p.id} className="p-2.5 rounded-lg bg-theme-bg border border-theme-border">
                    <span className="font-semibold text-theme-heading block">{p.title}</span>
                    <span className="text-theme-muted uppercase font-mono text-[10px]">{p.audience}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Instructor Live Class & Institutional Special Event Scheduler */}
        <LiveSessionScheduler
          heading="Instructor Live Class & Special Event Scheduler"
          subheading="Schedule Zoom sessions or reschedule/cancel classes only within your assigned training courses and institutional programs."
        />

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Users2 className="h-4 w-4 text-theme-link" />
            <h2 className="text-base font-bold font-heading text-theme-heading">
              Enrolled Participants in Your Assigned Programs ({participants.length})
            </h2>
          </div>
          {participants.length === 0 ? (
            <p className="text-xs text-theme-muted">
              No active participant enrollments in your assigned programs yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-theme-bg border-b border-theme-border text-theme-muted uppercase font-mono text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Participant Email</th>
                    <th className="py-2.5 px-3">Program Type</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Enrolled On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-divider">
                  {participants.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 font-medium text-theme-heading">{p.user_email}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] uppercase text-theme-link">
                        {p.program_type.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-3 capitalize text-theme-body">{p.status}</td>
                      <td className="py-2.5 px-3 font-mono text-theme-muted">
                        {new Date(p.enrolled_at).toLocaleDateString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
