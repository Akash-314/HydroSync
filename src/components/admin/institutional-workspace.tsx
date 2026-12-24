'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Building2,
  GraduationCap,
  School,
  Users2,
  Calendar,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  Clock,
  Bell,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { MediaUploadField, StringListInput } from '@/components/admin/cms-ui';
import type {
  ContentStatus,
  EnrollmentRow,
  EnrollmentStatus,
  InstitutionalEnquiryRow,
  InstitutionalProgramRow,
  InstitutionRow,
  InstructorAssignmentRow,
  InstructorRow,
  LiveSessionRow,
} from '@/lib/supabase/types';

type WorkspaceTab = 'programs' | 'institutions' | 'participants' | 'special_events';

const EMPTY_PROGRAM_FORM = {
  id: '',
  audience: 'school' as 'school' | 'college' | 'both',
  title: '',
  program_type: '',
  description: '',
  workshop_info: '',
  image_url: '',
  technologies: [] as string[],
  learning_areas: [] as string[],
  highlights: [] as string[],
  cta_text: '',
  cta_url: '',
  status: 'published' as ContentStatus,
};

const EMPTY_INSTITUTION_FORM = {
  id: '',
  name: '',
  institution_type: 'college' as InstitutionRow['institution_type'],
  city: '',
  state: '',
  contact_person: '',
  contact_email: '',
  contact_phone: '',
  website_url: '',
  status: 'active' as InstitutionRow['status'],
};

const EMPTY_EVENT_FORM = {
  title: '',
  institutional_program_id: '',
  institution_target: '',
  description: '',
  starts_at: '',
  ends_at: '',
  meeting_url: '',
  instructor_id: '',
  status: 'published' as ContentStatus,
  notify_participants: true,
};

export function InstitutionalWorkspace({
  initialAudience = 'all',
}: {
  initialAudience?: 'school' | 'college' | 'all';
}) {
  const [audienceFilter, setAudienceFilter] = React.useState<'school' | 'college' | 'all'>(initialAudience);
  const [tab, setTab] = React.useState<WorkspaceTab>('programs');
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [banner, setBanner] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [programs, setPrograms] = React.useState<InstitutionalProgramRow[]>([]);
  const [institutions, setInstitutions] = React.useState<InstitutionRow[]>([]);
  const [enquiries, setEnquiries] = React.useState<InstitutionalEnquiryRow[]>([]);
  const [instructors, setInstructors] = React.useState<InstructorRow[]>([]);
  const [assignments, setAssignments] = React.useState<InstructorAssignmentRow[]>([]);
  const [enrollments, setEnrollments] = React.useState<EnrollmentRow[]>([]);
  const [learners, setLearners] = React.useState<{ id: string; email: string; full_name: string | null }[]>([]);
  const [specialEvents, setSpecialEvents] = React.useState<LiveSessionRow[]>([]);

  const [progForm, setProgForm] = React.useState<typeof EMPTY_PROGRAM_FORM>({
    ...EMPTY_PROGRAM_FORM,
    audience: initialAudience === 'school' ? 'school' : 'college',
  });
  const [instForm, setInstForm] = React.useState<typeof EMPTY_INSTITUTION_FORM>({
    ...EMPTY_INSTITUTION_FORM,
    institution_type: initialAudience === 'school' ? 'school' : 'college',
  });
  const [eventForm, setEventForm] = React.useState(EMPTY_EVENT_FORM);

  // Instructor Assignment inline form
  const [assignProgId, setAssignProgId] = React.useState('');
  const [assignInstId, setAssignInstId] = React.useState('');

  // Participant Enrollment inline form
  const [partEmail, setPartEmail] = React.useState('');
  const [partProgId, setPartProgId] = React.useState('');
  const [partInstitutionId, setPartInstitutionId] = React.useState('');
  const [partInstitutionName, setPartInstitutionName] = React.useState('');
  const [partSourceEnqId, setPartSourceEnqId] = React.useState<string | null>(null);
  const [partNotes, setPartNotes] = React.useState('');

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/institutional');
      const data = await res.json();
      if (data.success) {
        setPrograms(data.programs || []);
        setInstitutions(data.institutions || []);
        setEnquiries(data.enquiries || []);
        setInstructors(data.instructors || []);
        setAssignments(data.assignments || []);
        setEnrollments(data.enrollments || []);
        setLearners(data.learners || []);
        setSpecialEvents(data.specialEvents || []);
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

  const visiblePrograms = React.useMemo(() => {
    if (audienceFilter === 'all') return programs;
    return programs.filter((p) => p.audience === audienceFilter || p.audience === 'both');
  }, [programs, audienceFilter]);

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/institutional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity: 'program', ...progForm }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save program.');
      setBanner({
        text: progForm.id ? 'Continuous learning program updated.' : 'Continuous learning program created.',
        type: 'success',
      });
      setProgForm({
        ...EMPTY_PROGRAM_FORM,
        audience: audienceFilter === 'school' ? 'school' : 'college',
      });
      await loadData();
    } catch (err: unknown) {
      setBanner({ text: err instanceof Error ? err.message : 'Save error', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleProgramStatus = async (prog: InstitutionalProgramRow) => {
    const nextStatus: ContentStatus = prog.status === 'published' ? 'draft' : 'published';
    const res = await fetch('/api/admin/institutional', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...prog, entity: 'program', status: nextStatus }),
    });
    if (res.ok) {
      await loadData();
      setBanner({
        text: nextStatus === 'published' ? `${prog.title} activated.` : `${prog.title} marked inactive (draft).`,
        type: 'success',
      });
    }
  };

  const handleDeleteProgram = async (id: string) => {
    if (!confirm('Delete this program permanently?')) return;
    const res = await fetch(`/api/admin/institutional?entity=program&id=${id}`, { method: 'DELETE' });
    if (res.ok) await loadData();
  };

  const handleSaveInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/institutional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity: 'institution', ...instForm }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not register institution.');
      setBanner({ text: 'Institution saved successfully.', type: 'success' });
      setInstForm({
        ...EMPTY_INSTITUTION_FORM,
        institution_type: audienceFilter === 'school' ? 'school' : 'college',
      });
      await loadData();
    } catch (err: unknown) {
      setBanner({ text: err instanceof Error ? err.message : 'Institution save error', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleAssignInstructor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignProgId || !assignInstId) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/instructors/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instructor_id: assignInstId,
          program_type: 'institutional_program',
          program_id: assignProgId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Assignment failed.');
      setAssignInstId('');
      setBanner({ text: 'Instructor assigned to institutional program.', type: 'success' });
      await loadData();
    } catch (err: unknown) {
      setBanner({ text: err instanceof Error ? err.message : 'Error assigning instructor', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveInstructorAssignment = async (id: string) => {
    await fetch(`/api/admin/instructors/assignments?id=${id}`, { method: 'DELETE' });
    setAssignments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleEnrollParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/institutional', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity: 'participant',
          user_email: partEmail,
          institutional_program_id: partProgId,
          institution_id: partInstitutionId || null,
          institution_name: partInstitutionName || null,
          source_enquiry_id: partSourceEnqId,
          notes: partNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Enrollment failed.');
      setBanner({ text: 'Participant approved, linked to institution, and enrolled in program.', type: 'success' });
      setPartEmail('');
      setPartSourceEnqId(null);
      setPartNotes('');
      await loadData();
    } catch (err: unknown) {
      setBanner({ text: err instanceof Error ? err.message : 'Error enrolling participant', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateParticipantStatus = async (enrollmentId: string, newStatus: EnrollmentStatus) => {
    const res = await fetch(`/api/admin/enrollments/${enrollmentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus, notes: `Updated to ${newStatus}` }),
    });
    if (res.ok) {
      setEnrollments((prev) => prev.map((e) => (e.id === enrollmentId ? { ...e, status: newStatus } : e)));
    }
  };

  const handleScheduleSpecialEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/live-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...eventForm,
          session_kind: 'special_live_event',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not schedule special event.');
      setBanner({
        text: `Institutional Special Event scheduled. ${data.notifiedCount || 0} active participant(s) notified.`,
        type: 'success',
      });
      setEventForm(EMPTY_EVENT_FORM);
      await loadData();
    } catch (err: unknown) {
      setBanner({ text: err instanceof Error ? err.message : 'Event schedule error', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const headerTitle =
    audienceFilter === 'school'
      ? 'School Continuous Learning'
      : audienceFilter === 'college'
        ? 'College Continuous Learning'
        : 'Schools & Colleges Continuous Learning';

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-brand-secondary">
            Year-Round Academic Partnerships (No Internship Seasons)
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            {headerTitle}
          </h1>
          <p className="text-xs text-theme-muted mt-1">
            Manage continuous school &amp; college programs, registered institutions, approved participants, instructors, and special live events.
          </p>
        </div>

        {/* View Switcher */}
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/schools">
            <Button variant={audienceFilter === 'school' ? 'primary' : 'outline'} size="sm" className="gap-1.5 text-xs">
              <School className="h-3.5 w-3.5" />
              <span>School View</span>
            </Button>
          </Link>
          <Link href="/admin/colleges">
            <Button variant={audienceFilter === 'college' ? 'primary' : 'outline'} size="sm" className="gap-1.5 text-xs">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>College View</span>
            </Button>
          </Link>
          <Link href="/admin/institutional">
            <Button variant={audienceFilter === 'all' ? 'primary' : 'outline'} size="sm" className="gap-1.5 text-xs">
              <Building2 className="h-3.5 w-3.5" />
              <span>Combined View</span>
            </Button>
          </Link>
        </div>
      </div>

      {banner && (
        <div className={banner.type === 'success' ? 'ds-alert-success' : 'ds-alert-error'}>
          {banner.text}
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-theme-border pb-3">
        <Button
          type="button"
          variant={tab === 'programs' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setTab('programs')}
          className="text-xs gap-1.5"
        >
          <Building2 className="h-3.5 w-3.5" />
          <span>Continuous Programs ({visiblePrograms.length})</span>
        </Button>
        <Button
          type="button"
          variant={tab === 'institutions' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setTab('institutions')}
          className="text-xs gap-1.5"
        >
          <School className="h-3.5 w-3.5" />
          <span>Registered Institutions ({institutions.length})</span>
        </Button>
        <Button
          type="button"
          variant={tab === 'participants' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setTab('participants')}
          className="text-xs gap-1.5"
        >
          <Users2 className="h-3.5 w-3.5" />
          <span>Participants &amp; Approvals ({enrollments.length})</span>
        </Button>
        <Button
          type="button"
          variant={tab === 'special_events' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setTab('special_events')}
          className="text-xs gap-1.5"
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>Institutional Special Events ({specialEvents.length})</span>
        </Button>
      </div>

      {/* TAB 1: CONTINUOUS SCHOOL / COLLEGE PROGRAMS & INSTRUCTOR ASSIGNMENTS */}
      {tab === 'programs' && (
        <div className="space-y-8">
          <form onSubmit={handleSaveProgram} className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold font-heading text-theme-heading">
                {progForm.id ? 'Edit Continuous Program' : 'Add Continuous Learning Program'}
              </h2>
              {progForm.id && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setProgForm({
                      ...EMPTY_PROGRAM_FORM,
                      audience: audienceFilter === 'school' ? 'school' : 'college',
                    })
                  }
                  className="text-xs"
                >
                  Cancel Edit
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="ds-label">Program Title *</label>
                <input
                  type="text"
                  required
                  value={progForm.title}
                  onChange={(e) => setProgForm({ ...progForm, title: e.target.value })}
                  placeholder="e.g. K-12 Robotics & IoT Lab Track / College Embedded MoU"
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Audience *</label>
                <Select
                  value={progForm.audience}
                  onChange={(e) => setProgForm({ ...progForm, audience: e.target.value as any })}
                >
                  <option value="school">School (K-12)</option>
                  <option value="college">College / University</option>
                  <option value="both">Both Schools &amp; Colleges</option>
                </Select>
              </div>
              <div>
                <label className="ds-label">Status *</label>
                <Select
                  value={progForm.status}
                  onChange={(e) => setProgForm({ ...progForm, status: e.target.value as ContentStatus })}
                >
                  <option value="published">Active (Published Continuous)</option>
                  <option value="draft">Inactive (Draft)</option>
                  <option value="archived">Archived</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="ds-label">Track Format / Type</label>
                <input
                  type="text"
                  value={progForm.program_type}
                  onChange={(e) => setProgForm({ ...progForm, program_type: e.target.value })}
                  placeholder="e.g. Year-Round STEM Lab, Academic MoU, Workshop Series"
                  className="ds-input"
                />
              </div>
              <MediaUploadField
                label="Program Image (Optional)"
                value={progForm.image_url}
                onChange={(url) => setProgForm({ ...progForm, image_url: url })}
                bucket="program-media"
                folder="institutional"
                accept="image/*"
              />
            </div>

            <div>
              <label className="ds-label">Program Description</label>
              <textarea
                rows={3}
                value={progForm.description}
                onChange={(e) => setProgForm({ ...progForm, description: e.target.value })}
                placeholder="Continuous curriculum goals, hands-on structure, and institution integration..."
                className="ds-textarea"
              />
            </div>

            <div>
              <label className="ds-label">Workshops &amp; Training Information</label>
              <textarea
                rows={2}
                value={progForm.workshop_info}
                onChange={(e) => setProgForm({ ...progForm, workshop_info: e.target.value })}
                placeholder="On-campus lab cadence, faculty orientation, or monthly workshop details..."
                className="ds-textarea"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StringListInput
                label="Technologies"
                items={progForm.technologies}
                onChange={(technologies) => setProgForm({ ...progForm, technologies })}
                placeholder="e.g. Arduino, STM32, ROS"
              />
              <StringListInput
                label="Learning Areas"
                items={progForm.learning_areas}
                onChange={(learning_areas) => setProgForm({ ...progForm, learning_areas })}
                placeholder="e.g. Sensor Integration, Edge AI"
              />
              <StringListInput
                label="Program Highlights"
                items={progForm.highlights}
                onChange={(highlights) => setProgForm({ ...progForm, highlights })}
                placeholder="e.g. Dedicated Hardware Kit"
              />
            </div>

            <div className="flex justify-end pt-2 border-t border-theme-border">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : progForm.id ? 'Update Continuous Program' : 'Create Continuous Program'}
              </Button>
            </div>
          </form>

          {/* Programs Table */}
          <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Program Title &amp; Audience</th>
                    <th className="py-3 px-4">Technologies &amp; Instructors</th>
                    <th className="py-3 px-4">Enrolled</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-theme-border/60">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-theme-muted">
                        Loading programs...
                      </td>
                    </tr>
                  ) : visiblePrograms.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-theme-muted">
                        No continuous programs added yet for this view.
                      </td>
                    </tr>
                  ) : (
                    visiblePrograms.map((p) => {
                      const progAssignments = assignments.filter((a) => a.institutional_program_id === p.id);
                      const progEnrolled = enrollments.filter(
                        (e) => e.institutional_program_id === p.id && e.status === 'active'
                      ).length;

                      return (
                        <tr key={p.id} className="hover:bg-theme-bg/50">
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-theme-heading block">{p.title}</span>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="px-1.5 py-0.5 rounded bg-theme-link/10 text-theme-link font-mono uppercase text-[10px]">
                                {p.audience}
                              </span>
                              {p.program_type && (
                                <span className="text-[11px] text-theme-muted">{p.program_type}</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            {(p.technologies || []).length > 0 && (
                              <span className="text-[11px] text-theme-body block">
                                Tech: {(p.technologies || []).join(', ')}
                              </span>
                            )}
                            {progAssignments.length > 0 && (
                              <span className="text-[11px] text-theme-link block mt-0.5">
                                Instructors:{' '}
                                {progAssignments
                                  .map((a) => instructors.find((i) => i.id === a.instructor_id)?.full_name || 'Instructor')
                                  .join(', ')}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-theme-heading">{progEnrolled} Active</td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => handleToggleProgramStatus(p)}
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                p.status === 'published'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                              }`}
                            >
                              {p.status === 'published' ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                              <span>{p.status === 'published' ? 'Active' : 'Inactive'}</span>
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setProgForm({
                                    id: p.id,
                                    audience: p.audience,
                                    title: p.title,
                                    program_type: p.program_type || '',
                                    description: p.description || '',
                                    workshop_info: p.workshop_info || '',
                                    image_url: p.image_url || '',
                                    technologies: p.technologies || [],
                                    learning_areas: p.learning_areas || [],
                                    highlights: p.highlights || [],
                                    cta_text: p.cta_text || '',
                                    cta_url: p.cta_url || '',
                                    status: p.status,
                                  });
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="h-7 w-7 p-0 text-theme-muted hover:text-theme-heading"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteProgram(p.id)}
                                className="h-7 w-7 p-0 text-red-500"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Instructor Assignment Box */}
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <h3 className="text-base font-bold font-heading text-theme-heading">
              Assign Instructors to Continuous Programs
            </h3>
            <form onSubmit={handleAssignInstructor} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="ds-label">Program *</label>
                <Select required value={assignProgId} onChange={(e) => setAssignProgId(e.target.value)}>
                  <option value="">Select program...</option>
                  {visiblePrograms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.audience})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="ds-label">Authorized Instructor *</label>
                <Select required value={assignInstId} onChange={(e) => setAssignInstId(e.target.value)}>
                  <option value="">Select instructor...</option>
                  {instructors.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.full_name} ({i.email})
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="submit" disabled={saving}>
                Assign Instructor
              </Button>
            </form>

            {assignments.length > 0 && (
              <div className="space-y-2 pt-2">
                {assignments.map((a) => {
                  const inst = instructors.find((i) => i.id === a.instructor_id);
                  const prog = programs.find((p) => p.id === a.institutional_program_id);
                  return (
                    <div
                      key={a.id}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-theme-border bg-theme-bg text-xs"
                    >
                      <span>
                        <strong className="text-theme-heading">{inst?.full_name || a.instructor_id}</strong> &rarr;{' '}
                        <span className="text-theme-link">{prog?.title || a.institutional_program_id}</span>
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveInstructorAssignment(a.id)}
                        className="h-7 w-7 p-0 text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REGISTERED INSTITUTIONS */}
      {tab === 'institutions' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveInstitution} className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <h2 className="text-base font-bold font-heading text-theme-heading">
              {instForm.id ? 'Edit Partner Institution' : 'Register School or College'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="ds-label">Institution Name *</label>
                <input
                  type="text"
                  required
                  value={instForm.name}
                  onChange={(e) => setInstForm({ ...instForm, name: e.target.value })}
                  placeholder="e.g. National Public School / RV College of Engineering"
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Institution Type *</label>
                <Select
                  value={instForm.institution_type}
                  onChange={(e) => setInstForm({ ...instForm, institution_type: e.target.value as any })}
                >
                  <option value="school">School</option>
                  <option value="college">College</option>
                  <option value="university">University</option>
                  <option value="polytechnic">Polytechnic</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <input
                type="text"
                value={instForm.city}
                onChange={(e) => setInstForm({ ...instForm, city: e.target.value })}
                placeholder="City"
                className="ds-input"
              />
              <input
                type="text"
                value={instForm.state}
                onChange={(e) => setInstForm({ ...instForm, state: e.target.value })}
                placeholder="State"
                className="ds-input"
              />
              <input
                type="text"
                value={instForm.contact_person}
                onChange={(e) => setInstForm({ ...instForm, contact_person: e.target.value })}
                placeholder="Coordinator / Principal Name"
                className="ds-input"
              />
              <input
                type="email"
                value={instForm.contact_email}
                onChange={(e) => setInstForm({ ...instForm, contact_email: e.target.value })}
                placeholder="Coordinator Email"
                className="ds-input"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {instForm.id ? 'Update Institution' : 'Register Institution'}
              </Button>
            </div>
          </form>

          <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Institution Name</th>
                  <th className="py-3 px-4">Type &amp; Location</th>
                  <th className="py-3 px-4">Coordinator</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-border/60">
                {institutions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-theme-muted">
                      No partner schools or colleges registered yet.
                    </td>
                  </tr>
                ) : (
                  institutions.map((inst) => (
                    <tr key={inst.id}>
                      <td className="py-3 px-4 font-bold text-theme-heading">{inst.name}</td>
                      <td className="py-3 px-4 text-theme-muted">
                        <span className="uppercase font-mono text-[10px] mr-2 text-theme-link">
                          {inst.institution_type}
                        </span>
                        {[inst.city, inst.state].filter(Boolean).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-theme-body">
                        {[inst.contact_person, inst.contact_email].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="py-3 px-4 capitalize">{inst.status}</td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setInstForm({
                              id: inst.id,
                              name: inst.name,
                              institution_type: inst.institution_type,
                              city: inst.city || '',
                              state: inst.state || '',
                              contact_person: inst.contact_person || '',
                              contact_email: inst.contact_email || '',
                              contact_phone: inst.contact_phone || '',
                              website_url: inst.website_url || '',
                              status: inst.status,
                            })
                          }
                          className="h-7 w-7 p-0"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PARTICIPANTS & ENQUIRIES APPROVAL */}
      {tab === 'participants' && (
        <div className="space-y-6">
          <form onSubmit={handleEnrollParticipant} className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <h2 className="text-base font-bold font-heading text-theme-heading">
              Approve &amp; Enroll Participant in School / College Program
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="ds-label">Verified Participant Email *</label>
                <input
                  type="email"
                  required
                  list="inst-confirmed-learners"
                  value={partEmail}
                  onChange={(e) => setPartEmail(e.target.value)}
                  placeholder="student@institution.edu"
                  className="ds-input"
                />
                <datalist id="inst-confirmed-learners">
                  {learners.map((l) => (
                    <option key={l.id} value={l.email}>
                      {l.full_name || l.email}
                    </option>
                  ))}
                </datalist>
              </div>
              <div>
                <label className="ds-label">Target Institutional Program *</label>
                <Select required value={partProgId} onChange={(e) => setPartProgId(e.target.value)}>
                  <option value="">Select school/college program...</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.audience})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="ds-label">Registered Institution</label>
                <Select
                  value={partInstitutionId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setPartInstitutionId(id);
                    const found = institutions.find((i) => i.id === id);
                    if (found) setPartInstitutionName(found.name);
                  }}
                >
                  <option value="">Select registered institution...</option>
                  {institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.institution_type})
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label className="ds-label">Or Institution Name (If Unlisted)</label>
                <input
                  type="text"
                  value={partInstitutionName}
                  onChange={(e) => setPartInstitutionName(e.target.value)}
                  placeholder="Institution name associated with this participant"
                  className="ds-input"
                />
              </div>
              <Button type="submit" disabled={saving}>
                Approve &amp; Enroll Participant
              </Button>
            </div>
          </form>

          {/* Enrolled Participants Table */}
          <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Participant</th>
                  <th className="py-3 px-4">Institution Association</th>
                  <th className="py-3 px-4">Program</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-border/60">
                {enrollments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-theme-muted">
                      No school or college participants enrolled yet.
                    </td>
                  </tr>
                ) : (
                  enrollments.map((enr) => {
                    const prog = programs.find((p) => p.id === enr.institutional_program_id);
                    return (
                      <tr key={enr.id}>
                        <td className="py-3 px-4 font-semibold text-theme-heading">{enr.user_email}</td>
                        <td className="py-3 px-4 text-theme-body">{enr.institution_name || '—'}</td>
                        <td className="py-3 px-4 text-theme-link">{prog?.title || 'Program'}</td>
                        <td className="py-3 px-4">
                          <Select
                            value={enr.status}
                            onChange={(e) =>
                              handleUpdateParticipantStatus(enr.id, e.target.value as EnrollmentStatus)
                            }
                            className="h-8 text-xs w-32"
                          >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="completed">Completed</option>
                            <option value="withdrawn">Withdrawn</option>
                          </Select>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {enquiries.length > 0 && (
            <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-3">
              <h3 className="text-sm font-bold text-theme-heading">Recent Institutional Enquiries</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {enquiries.slice(0, 8).map((enq) => (
                  <div key={enq.id} className="p-3.5 rounded-xl border border-theme-border bg-theme-bg flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-theme-heading">{enq.institution_name}</p>
                      <p className="text-theme-muted">
                        {enq.contact_person} &bull; {enq.email}
                      </p>
                      <p className="text-theme-link text-[11px] mt-0.5">{enq.program_interest}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setPartEmail(enq.email);
                        setPartInstitutionName(enq.institution_name);
                        setPartSourceEnqId(enq.id);
                      }}
                    >
                      Prepare Enroll
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: INSTITUTIONAL SPECIAL EVENTS (SHARED LIVE_SESSIONS + SCOPED NOTIFICATIONS) */}
      {tab === 'special_events' && (
        <div className="space-y-6">
          <form onSubmit={handleScheduleSpecialEvent} className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold font-heading text-theme-heading">
                  Schedule Institutional Special Event
                </h2>
                <p className="text-xs text-theme-muted mt-0.5">
                  Uses the shared Live Session system (`special_live_event`). Notifies ONLY active participants enrolled in the selected School or College program.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-theme-link/10 text-theme-link text-[11px] font-semibold shrink-0">
                <Bell className="h-3.5 w-3.5" /> Scoped Notifications
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="ds-label">Special Event Title *</label>
                <input
                  type="text"
                  required
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  placeholder="e.g. Robotics Demonstration / Expert Embedded Systems Lecture"
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Target School/College Program *</label>
                <Select
                  required
                  value={eventForm.institutional_program_id}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, institutional_program_id: e.target.value })
                  }
                >
                  <option value="">Select continuous program...</option>
                  {visiblePrograms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.audience})
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="ds-label">Starts At</label>
                <input
                  type="datetime-local"
                  value={eventForm.starts_at}
                  onChange={(e) => setEventForm({ ...eventForm, starts_at: e.target.value })}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Ends At</label>
                <input
                  type="datetime-local"
                  value={eventForm.ends_at}
                  onChange={(e) => setEventForm({ ...eventForm, ends_at: e.target.value })}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Partner Institution Label</label>
                <input
                  type="text"
                  value={eventForm.institution_target}
                  onChange={(e) => setEventForm({ ...eventForm, institution_target: e.target.value })}
                  placeholder="Optional school/college name"
                  className="ds-input"
                />
              </div>
              <div>
                <label className="ds-label">Assigned Instructor</label>
                <Select
                  value={eventForm.instructor_id}
                  onChange={(e) => setEventForm({ ...eventForm, instructor_id: e.target.value })}
                >
                  <option value="">Optional instructor...</option>
                  {instructors.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.full_name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="url"
                value={eventForm.meeting_url}
                onChange={(e) => setEventForm({ ...eventForm, meeting_url: e.target.value })}
                placeholder="Live Meeting / Stream URL (Optional)"
                className="ds-input"
              />
              <input
                type="text"
                value={eventForm.description}
                onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                placeholder="Session agenda, speaker, or lab room details..."
                className="ds-input"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-theme-border">
              <label className="inline-flex items-center gap-2 text-xs text-theme-heading cursor-pointer">
                <input
                  type="checkbox"
                  checked={eventForm.notify_participants}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, notify_participants: e.target.checked })
                  }
                  className="rounded border-theme-border"
                />
                <span>Notify active enrolled participants in this program immediately</span>
              </label>

              <Button type="submit" disabled={saving} className="gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                <span>{saving ? 'Scheduling...' : 'Schedule Special Event'}</span>
              </Button>
            </div>
          </form>

          <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Special Event</th>
                  <th className="py-3 px-4">Program &amp; Institution</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-border/60">
                {specialEvents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-theme-muted">
                      No institutional special events scheduled yet.
                    </td>
                  </tr>
                ) : (
                  specialEvents.map((ev) => {
                    const prog = programs.find((p) => p.id === ev.institutional_program_id);
                    return (
                      <tr key={ev.id}>
                        <td className="py-3 px-4">
                          <span className="font-bold text-theme-heading block">{ev.title}</span>
                          {ev.description && <span className="text-theme-muted">{ev.description}</span>}
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-theme-link font-medium block">
                            {prog?.title || ev.institutional_program_id}
                          </span>
                          {ev.institution_target && (
                            <span className="text-[11px] text-theme-muted">{ev.institution_target}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-theme-muted">
                          {ev.starts_at ? new Date(ev.starts_at).toLocaleString('en-IN') : 'TBD'}
                        </td>
                        <td className="py-3 px-4 capitalize">{ev.session_status}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
