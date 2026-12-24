'use client';

import * as React from 'react';
import {
  Users2,
  UserCheck,
  GraduationCap,
  Plus,
  History,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type {
  EnrollmentRow,
  EnrollmentStatus,
  EnrollmentStatusHistoryRow,
  EnrollmentProgramType,
  InstructorRow,
  InstructorAssignmentRow,
} from '@/lib/supabase/types';

interface ProgramRef {
  id: string;
  title: string;
}

interface CourseBatchRef {
  id: string;
  course_id: string | null;
  batch_name: string | null;
  start_date: string | null;
  schedule: string | null;
  is_open: boolean;
  capacity?: number | null;
  seats_booked?: number;
}

export default function AdminEnrollmentsPage() {
  const [tab, setTab] = React.useState<'enrollments' | 'instructors'>('enrollments');
  const [loading, setLoading] = React.useState(true);
  const [banner, setBanner] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [enrollments, setEnrollments] = React.useState<EnrollmentRow[]>([]);
  const [programs, setPrograms] = React.useState<{
    courses: ProgramRef[];
    internships: ProgramRef[];
    institutional: ProgramRef[];
  }>({ courses: [], internships: [], institutional: [] });
  const [learners, setLearners] = React.useState<{ id: string; email: string; full_name: string | null; email_confirmed: boolean }[]>([]);
  const [courseBatches, setCourseBatches] = React.useState<CourseBatchRef[]>([]);
  const [pendingApps, setPendingApps] = React.useState<{
    internships: { id: string; application_id: string; full_name: string; email: string; preferred_program: string; status: string }[];
    courses: { id: string; enquiry_id: string; full_name: string; email: string; course_of_interest: string; course_id?: string | null; course_batch_id?: string | null; metadata?: Record<string, any> | null; status: string }[];
  }>({ internships: [], courses: [] });

  // Enrollment form
  const [showEnrollModal, setShowEnrollModal] = React.useState(false);
  const [userEmail, setUserEmail] = React.useState('');
  const [programType, setProgramType] = React.useState<EnrollmentProgramType>('course');
  const [programId, setProgramId] = React.useState('');
  const [batchId, setBatchId] = React.useState('');
  const [sourceAppType, setSourceAppType] = React.useState<'direct_admin' | 'course_enquiry' | 'internship_application'>('direct_admin');
  const [sourceAppId, setSourceAppId] = React.useState<string | null>(null);
  const [enrollStatus, setEnrollStatus] = React.useState<EnrollmentStatus>('active');
  const [enrollNotes, setEnrollNotes] = React.useState('');

  // History modal
  const [historyModal, setHistoryModal] = React.useState<{
    enrollment: EnrollmentRow;
    history: EnrollmentStatusHistoryRow[];
  } | null>(null);

  // Instructor Assignments state
  const [instructors, setInstructors] = React.useState<InstructorRow[]>([]);
  const [assignments, setAssignments] = React.useState<InstructorAssignmentRow[]>([]);
  const [assignInstructorId, setAssignInstructorId] = React.useState('');
  const [assignProgramType, setAssignProgramType] = React.useState<EnrollmentProgramType>('course');
  const [assignProgramId, setAssignProgramId] = React.useState('');
  const [assignCourseBatchId, setAssignCourseBatchId] = React.useState('');

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [enrRes, instRes] = await Promise.all([
        fetch('/api/admin/enrollments'),
        fetch('/api/admin/instructors/assignments'),
      ]);
      const [enrData, instData] = await Promise.all([enrRes.json(), instRes.json()]);

      if (enrData.success) {
        setEnrollments(enrData.enrollments || []);
        setPrograms(enrData.programs || { courses: [], internships: [], institutional: [] });
        setCourseBatches(enrData.batches?.courses || []);
        setLearners(enrData.learners || []);
        setPendingApps(enrData.pendingApplications || { internships: [], courses: [] });
      }
      if (instData.success) {
        setInstructors(instData.instructors || []);
        setAssignments(instData.assignments || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const getProgramList = (type: EnrollmentProgramType): ProgramRef[] => {
    if (type === 'course') return programs.courses;
    if (type === 'internship') return programs.internships;
    return programs.institutional;
  };

  const resolveProgramTitle = (e: {
    program_type: EnrollmentProgramType;
    course_id: string | null;
    internship_program_id: string | null;
    institutional_program_id: string | null;
  }) => {
    if (e.program_type === 'course') {
      return programs.courses.find((c) => c.id === e.course_id)?.title || 'Course';
    }
    if (e.program_type === 'internship') {
      return programs.internships.find((i) => i.id === e.internship_program_id)?.title || 'Internship';
    }
    return programs.institutional.find((p) => p.id === e.institutional_program_id)?.title || 'Institutional Program';
  };

  const resolveBatchName = (courseBatchId: string | null | undefined) => {
    if (!courseBatchId) return null;
    return courseBatches.find((b) => b.id === courseBatchId)?.batch_name || null;
  };

  const handleCreateEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const res = await fetch('/api/admin/enrollments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_email: userEmail,
        program_type: programType,
        program_id: programId,
        batch_id: programType === 'course' && batchId ? batchId : null,
        source_application_type: sourceAppType,
        source_application_id: sourceAppId,
        status: enrollStatus,
        notes: enrollNotes,
      }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setBanner({
        text: data.trainingEnrollment
          ? 'Participant enrollment created in training_enrollments and recorded in history.'
          : 'Participant enrollment created and recorded in history.',
        type: 'success',
      });
      setShowEnrollModal(false);
      setUserEmail('');
      setBatchId('');
      setSourceAppType('direct_admin');
      setSourceAppId(null);
      setEnrollNotes('');
      loadData();
    } else {
      setBanner({ text: data.message || 'Could not create enrollment.', type: 'error' });
    }
  };

  const handleStatusUpdate = async (id: string, newStatus: EnrollmentStatus) => {
    const res = await fetch(`/api/admin/enrollments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus, notes: `Updated to ${newStatus} from Admin Portal` }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setEnrollments((prev) => prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r)));
      setBanner({ text: `Enrollment updated to "${newStatus}" and logged to history.`, type: 'success' });
    } else {
      setBanner({ text: data.message || 'Status update failed.', type: 'error' });
    }
  };

  const openHistory = async (enrollment: EnrollmentRow) => {
    const res = await fetch(`/api/admin/enrollments/${enrollment.id}`);
    const data = await res.json();
    if (data.success) {
      setHistoryModal({ enrollment, history: data.history || [] });
    }
  };

  const handleAssignInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const res = await fetch('/api/admin/instructors/assignments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instructor_id: assignInstructorId,
        program_type: assignProgramType,
        program_id: assignProgramId,
        course_batch_id:
          assignProgramType === 'course' && assignCourseBatchId ? assignCourseBatchId : null,
      }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setBanner({ text: 'Instructor assigned successfully.', type: 'success' });
      setAssignCourseBatchId('');
      loadData();
    } else {
      setBanner({ text: data.message || 'Assignment failed.', type: 'error' });
    }
  };

  const handleRemoveAssignment = async (id: string) => {
    const res = await fetch(`/api/admin/instructors/assignments?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setAssignments((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const confirmedLearners = learners;

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-theme-link">
            Participants &amp; Teaching Roster
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            Enrollments &amp; Instructor Assignments
          </h1>
          <p className="text-sm text-theme-muted mt-1">
            Approve verified users into active enrollments and assign authorized instructors to programs. Submitted applications alone never count as active enrollments.
          </p>
        </div>

        <Button
          onClick={() => {
            const list = getProgramList(programType);
            if (!programId && list[0]?.id) setProgramId(list[0].id);
            setBatchId('');
            setSourceAppType('direct_admin');
            setSourceAppId(null);
            setShowEnrollModal(true);
          }}
          variant="primary"
          size="md"
          className="gap-1.5 shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Approve &amp; Enroll User</span>
        </Button>
      </div>

      {banner && (
        <div className={banner.type === 'success' ? 'ds-alert-success' : 'ds-alert-error'}>
          {banner.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-theme-border pb-3">
        <Button
          type="button"
          variant={tab === 'enrollments' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setTab('enrollments')}
          className="gap-1.5"
        >
          <UserCheck className="h-4 w-4" />
          <span>Participant Enrollments ({enrollments.length})</span>
        </Button>
        <Button
          type="button"
          variant={tab === 'instructors' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setTab('instructors')}
          className="gap-1.5"
        >
          <GraduationCap className="h-4 w-4" />
          <span>Instructor Program Assignments ({assignments.length})</span>
        </Button>
      </div>

      {tab === 'enrollments' ? (
        <div className="space-y-8">
          <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-theme-bg border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Verified User</th>
                    <th className="py-3 px-4">Program</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Enrolled Date</th>
                    <th className="py-3 px-4 text-right">History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-divider">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-theme-muted">
                        Loading enrollments...
                      </td>
                    </tr>
                  ) : enrollments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-theme-muted">
                        No enrollments activated yet. Click &ldquo;Approve &amp; Enroll User&rdquo; to enroll a confirmed learner.
                      </td>
                    </tr>
                  ) : (
                    enrollments.map((enr) => (
                      <tr key={enr.id} className="hover:bg-theme-bg/50 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-semibold text-theme-heading block">{enr.user_email}</span>
                          <span className="text-[10px] font-mono text-theme-muted">{enr.user_id}</span>
                        </td>
                        <td className="py-3 px-4 font-medium text-theme-heading">
                          <span>{resolveProgramTitle(enr)}</span>
                          {resolveBatchName(enr.course_batch_id) && (
                            <span className="block text-[11px] text-theme-link font-mono mt-0.5">
                              Batch: {resolveBatchName(enr.course_batch_id)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 uppercase font-mono text-[10px] text-theme-link">
                          {enr.program_type.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4">
                          <Select
                            value={enr.status}
                            onChange={(e) => handleStatusUpdate(enr.id, e.target.value as EnrollmentStatus)}
                            className="h-8 text-xs min-w-[130px]"
                          >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="completed">Completed</option>
                            <option value="withdrawn">Withdrawn</option>
                          </Select>
                        </td>
                        <td className="py-3 px-4 text-theme-muted font-mono text-[11px]">
                          {new Date(enr.enrolled_at).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openHistory(enr)}
                            className="h-7 gap-1"
                          >
                            <History className="h-3.5 w-3.5" />
                            <span>Log</span>
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pending Submitted Applications Reference */}
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Users2 className="h-4 w-4 text-theme-link" />
              <h2 className="text-base font-bold font-heading text-theme-heading">
                Recent Applications / Enquiries (Unenrolled Until Approved)
              </h2>
            </div>
            <p className="text-xs text-theme-muted">
              Only applicants with a confirmed account in HydroSync Auth can be converted into an active enrollment.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {pendingApps.internships.slice(0, 6).map((app) => (
                <div
                  key={app.id}
                  className="rounded-xl border border-theme-border bg-theme-bg p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-theme-heading">{app.full_name}</p>
                    <p className="text-theme-muted font-mono">{app.email}</p>
                    <p className="text-theme-body mt-1">
                      Internship: {app.preferred_program} ({app.status})
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setUserEmail(app.email);
                      setProgramType('internship');
                      setProgramId(programs.internships[0]?.id || '');
                      setShowEnrollModal(true);
                    }}
                  >
                    Enroll
                  </Button>
                </div>
              ))}
              {pendingApps.courses.slice(0, 6).map((enq) => (
                <div
                  key={enq.id}
                  className="rounded-xl border border-theme-border bg-theme-bg p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-theme-heading">{enq.full_name}</p>
                    <p className="text-theme-muted font-mono">{enq.email}</p>
                    <p className="text-theme-body mt-1">
                      Course Enquiry: {enq.course_of_interest} ({enq.status})
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const matchedCourse =
                        programs.courses.find((c) => c.id === enq.course_id) ||
                        programs.courses.find(
                          (c) =>
                            c.title.toLowerCase().trim() ===
                            (enq.course_of_interest || '').toLowerCase().trim()
                        ) ||
                        programs.courses[0];
                      const preBatchId =
                        enq.course_batch_id ||
                        (enq.metadata?.selected_batch_id as string | undefined) ||
                        '';
                      setUserEmail(enq.email);
                      setProgramType('course');
                      setProgramId(matchedCourse?.id || '');
                      setBatchId(preBatchId);
                      setSourceAppType('course_enquiry');
                      setSourceAppId(enq.id);
                      setShowEnrollModal(true);
                    }}
                  >
                    Enroll
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Assign Instructor Form (Managers + Owner) */}
          <form
            onSubmit={handleAssignInstructor}
            className="lg:col-span-5 rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4 self-start"
          >
            <h2 className="text-base font-bold font-heading text-theme-heading">
              Assign Instructor to Program
            </h2>
            <div>
              <label className="ds-label">Authorized Instructor *</label>
              <Select
                required
                value={assignInstructorId}
                onChange={(e) => setAssignInstructorId(e.target.value)}
              >
                <option value="">Select instructor...</option>
                {instructors
                  .filter((i) => i.is_active)
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.full_name} ({i.email})
                    </option>
                  ))}
              </Select>
            </div>
            <div>
              <label className="ds-label">Program Type *</label>
              <Select
                value={assignProgramType}
                onChange={(e) => {
                  const next = e.target.value as EnrollmentProgramType;
                  setAssignProgramType(next);
                  setAssignProgramId(getProgramList(next)[0]?.id || '');
                }}
              >
                <option value="course">Course</option>
                <option value="internship">Internship Program</option>
                <option value="institutional_program">School / College Program</option>
              </Select>
            </div>
            <div>
              <label className="ds-label">Program *</label>
              <Select
                required
                value={assignProgramId}
                onChange={(e) => {
                  setAssignProgramId(e.target.value);
                  setAssignCourseBatchId('');
                }}
              >
                <option value="">Select program...</option>
                {getProgramList(assignProgramType).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </Select>
            </div>
            {assignProgramType === 'course' && assignProgramId && (
              <div>
                <label className="ds-label">Specific Course Batch (Optional)</label>
                <Select
                  value={assignCourseBatchId}
                  onChange={(e) => setAssignCourseBatchId(e.target.value)}
                >
                  <option value="">All Batches for Course</option>
                  {courseBatches
                    .filter((b) => b.course_id === assignProgramId)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.batch_name || 'Batch'}
                        {b.start_date ? ` (${b.start_date})` : ''}
                      </option>
                    ))}
                </Select>
              </div>
            )}
            <Button type="submit" variant="primary" size="md" className="w-full">
              Assign Instructor
            </Button>
          </form>

          {/* Current Assignments List */}
          <div className="lg:col-span-7 rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-theme-bg border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Instructor</th>
                    <th className="py-3 px-4">Program</th>
                    <th className="py-3 px-4">Assigned By</th>
                    <th className="py-3 px-4 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-divider">
                  {assignments.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-theme-muted">
                        No instructor assignments created yet.
                      </td>
                    </tr>
                  ) : (
                    assignments.map((a) => {
                      const inst = instructors.find((i) => i.id === a.instructor_id);
                      return (
                        <tr key={a.id} className="hover:bg-theme-bg/50">
                          <td className="py-3 px-4 font-semibold text-theme-heading">
                            {inst?.full_name || a.instructor_id}
                          </td>
                          <td className="py-3 px-4 text-theme-body">
                            <span>{resolveProgramTitle(a)}</span>
                            {resolveBatchName(a.course_batch_id) && (
                              <span className="block text-[11px] font-mono text-theme-link">
                                Batch: {resolveBatchName(a.course_batch_id)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-theme-muted font-mono text-[11px]">
                            {a.assigned_by_email || '—'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveAssignment(a.id)}
                              className="h-7 w-7 p-0 text-theme-error"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create Enrollment Modal */}
      {showEnrollModal && (
        <div className="fixed inset-0 z-50 bg-[#07152B]/75 flex items-center justify-center p-4">
          <div className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-md p-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between pb-2 border-b border-theme-border">
              <h3 className="text-base font-bold font-heading text-theme-heading">
                Approve &amp; Create Enrollment
              </h3>
              <button
                type="button"
                onClick={() => setShowEnrollModal(false)}
                className="text-theme-muted hover:text-theme-heading"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateEnrollment} className="space-y-4">
              <div>
                <label className="ds-label">Verified User Email *</label>
                <input
                  type="email"
                  required
                  list="confirmed-learners-list"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="learner@example.com"
                  className="ds-input"
                />
                <datalist id="confirmed-learners-list">
                  {confirmedLearners.map((l) => (
                    <option key={l.id} value={l.email}>
                      {l.full_name || l.email}
                    </option>
                  ))}
                </datalist>
              </div>

              <div>
                <label className="ds-label">Program Type *</label>
                <Select
                  value={programType}
                  onChange={(e) => {
                    const next = e.target.value as EnrollmentProgramType;
                    setProgramType(next);
                    setProgramId(getProgramList(next)[0]?.id || '');
                    setBatchId('');
                  }}
                >
                  <option value="course">Course</option>
                  <option value="internship">Internship Program</option>
                  <option value="institutional_program">Institutional Program</option>
                </Select>
              </div>

              <div>
                <label className="ds-label">Target Program *</label>
                <Select
                  required
                  value={programId}
                  onChange={(e) => {
                    setProgramId(e.target.value);
                    setBatchId('');
                  }}
                >
                  <option value="">Select published or drafted program...</option>
                  {getProgramList(programType).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </div>

              {programType === 'course' && programId && (
                <div>
                  <label className="ds-label">Course Batch (Optional)</label>
                  <Select value={batchId} onChange={(e) => setBatchId(e.target.value)}>
                    <option value="">No specific batch assigned</option>
                    {courseBatches
                      .filter((b) => b.course_id === programId)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.batch_name || 'Scheduled Batch'}
                          {b.start_date ? ` (${b.start_date})` : ''}
                          {!b.is_open ? ' [Enrollment Closed]' : ''}
                        </option>
                      ))}
                  </Select>
                </div>
              )}

              <div>
                <label className="ds-label">Initial Enrollment Status *</label>
                <Select
                  value={enrollStatus}
                  onChange={(e) => setEnrollStatus(e.target.value as EnrollmentStatus)}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="completed">Completed</option>
                  <option value="withdrawn">Withdrawn</option>
                </Select>
              </div>

              <div>
                <label className="ds-label">Approval Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={enrollNotes}
                  onChange={(e) => setEnrollNotes(e.target.value)}
                  placeholder="Batch notes or approval reason..."
                  className="ds-textarea"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-theme-border">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowEnrollModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Create Enrollment
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-[#07152B]/75 flex items-center justify-center p-4">
          <div className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between pb-2 border-b border-theme-border">
              <h3 className="text-base font-bold font-heading text-theme-heading">
                Enrollment History — {historyModal.enrollment.user_email}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="text-theme-muted hover:text-theme-heading"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {historyModal.history.length === 0 ? (
                <p className="text-xs text-theme-muted">No status transitions recorded.</p>
              ) : (
                historyModal.history.map((h) => (
                  <div key={h.id} className="rounded-xl border border-theme-border bg-theme-bg p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-theme-heading">
                        {h.old_status ? `${h.old_status} -> ${h.new_status}` : `Initial: ${h.new_status}`}
                      </span>
                      <span className="font-mono text-[11px] text-theme-muted">
                        {new Date(h.created_at).toLocaleString('en-IN')}
                      </span>
                    </div>
                    {h.changed_by_email && (
                      <p className="text-theme-muted">By: {h.changed_by_email}</p>
                    )}
                    {h.notes && <p className="text-theme-body">{h.notes}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
