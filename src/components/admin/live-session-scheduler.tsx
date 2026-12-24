'use client';

import * as React from 'react';
import {
  Video,
  Calendar,
  Clock,
  History,
  Edit3,
  Trash2,
  XCircle,
  X,
  Lock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { MediaUploadField } from '@/components/admin/cms-ui';
import {
  COMMON_TIMEZONES,
  formatSessionScheduleInZone,
  getSessionTypeLabel,
  utcIsoToZonedParts,
} from '@/lib/supabase/services/live-sessions';
import type {
  ContentStatus,
  LiveSessionCategory,
  LiveSessionHistoryRow,
  LiveSessionRow,
  LiveSessionWorkflowStatus,
} from '@/lib/supabase/types';

interface SchedulerMeta {
  courses: { id: string; title: string; slug: string; status: string }[];
  courseBatches: { id: string; course_id: string | null; batch_name: string | null; start_date: string | null }[];
  institutionalPrograms: { id: string; title: string; audience: 'school' | 'college' | 'both'; status: string }[];
  instructors: { id: string; full_name: string; email: string }[];
}

const DEFAULT_FORM = {
  id: '',
  title: '',
  session_category: 'regular_training_class' as LiveSessionCategory,
  course_id: '',
  course_batch_id: '',
  institutional_program_id: '',
  institution_target: '',
  scheduled_date: '',
  start_time: '10:00',
  end_time: '11:30',
  timezone: 'Asia/Kolkata',
  meeting_url: '',
  meeting_password: '',
  thumbnail_url: '',
  description: '',
  additional_instructions: '',
  instructor_id: '',
  workflow_stage: 'published' as 'draft' | 'scheduled' | 'published' | 'cancelled' | 'completed',
  visibility_scope: 'enrolled_only' as 'public' | 'enrolled_only' | 'institution_private',
  change_notes: '',
};

export function LiveSessionScheduler({
  heading = 'Live Class Scheduling System',
  subheading = 'Schedule Zoom live training classes and school/college special events for active enrolled participants.',
}: {
  heading?: string;
  subheading?: string;
}) {
  const [sessions, setSessions] = React.useState<LiveSessionRow[]>([]);
  const [meta, setMeta] = React.useState<SchedulerMeta>({
    courses: [],
    courseBatches: [],
    institutionalPrograms: [],
    instructors: [],
  });
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [actorInstructorId, setActorInstructorId] = React.useState<string | null>(null);

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState(DEFAULT_FORM);
  const [banner, setBanner] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [historyModal, setHistoryModal] = React.useState<{
    session: LiveSessionRow;
    history: LiveSessionHistoryRow[];
  } | null>(null);

  const loadSessions = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/live-sessions?meta=1', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setSessions(data.sessions || []);
        setMeta(
          data.meta || { courses: [], courseBatches: [], institutionalPrograms: [], instructors: [] }
        );
        setIsAdmin(Boolean(data.isAdmin));
        setActorInstructorId(data.actorInstructorId || null);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const filteredCourseBatches = React.useMemo(() => {
    if (!form.course_id) return [];
    return meta.courseBatches.filter((b) => b.course_id === form.course_id);
  }, [meta.courseBatches, form.course_id]);

  const filteredInstPrograms = React.useMemo(() => {
    if (form.session_category === 'school_special_event') {
      return meta.institutionalPrograms.filter((p) => p.audience === 'school' || p.audience === 'both');
    }
    if (form.session_category === 'college_special_event') {
      return meta.institutionalPrograms.filter((p) => p.audience === 'college' || p.audience === 'both');
    }
    return [];
  }, [meta.institutionalPrograms, form.session_category]);

  const resolveStatusFields = (
    stage: typeof DEFAULT_FORM.workflow_stage
  ): { status: ContentStatus; session_status: LiveSessionWorkflowStatus } => {
    switch (stage) {
      case 'draft':
        return { status: 'draft', session_status: 'scheduled' };
      case 'scheduled':
        return { status: 'draft', session_status: 'scheduled' };
      case 'published':
        return { status: 'published', session_status: 'scheduled' };
      case 'cancelled':
        return { status: 'published', session_status: 'cancelled' };
      case 'completed':
        return { status: 'published', session_status: 'completed' };
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);

    try {
      const { status, session_status } = resolveStatusFields(form.workflow_stage);
      const isEditing = Boolean(form.id);
      const res = await fetch('/api/live-sessions', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isEditing ? { id: form.id } : {}),
          title: form.title,
          session_category: form.session_category,
          course_id: form.session_category === 'regular_training_class' ? form.course_id || null : null,
          course_batch_id:
            form.session_category === 'regular_training_class' ? form.course_batch_id || null : null,
          institutional_program_id:
            form.session_category !== 'regular_training_class'
              ? form.institutional_program_id || null
              : null,
          institution_target: form.institution_target || null,
          scheduled_date: form.scheduled_date,
          start_time: form.start_time,
          end_time: form.end_time,
          timezone: form.timezone,
          meeting_url: form.meeting_url || null,
          meeting_password: form.meeting_password || null,
          thumbnail_url: form.thumbnail_url || null,
          description: form.description || null,
          additional_instructions: form.additional_instructions || null,
          instructor_id: form.instructor_id || actorInstructorId || null,
          status,
          session_status,
          visibility_scope: form.visibility_scope,
          change_notes: form.change_notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not save live session.');
      }

      const notifMsg =
        data.notifiedCount > 0
          ? ` ${data.notifiedCount} active participant(s) notified.`
          : data.notificationDeduped
            ? ' Schedule unchanged — duplicate notification suppressed.'
            : '';

      setBanner({
        text: `${isEditing ? 'Session updated' : 'Session created'}.${notifMsg}`,
        type: 'success',
      });
      setForm(DEFAULT_FORM);
      await loadSessions();
    } catch (err: unknown) {
      setBanner({ text: err instanceof Error ? err.message : 'Save error', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (s: LiveSessionRow) => {
    const tz = s.timezone || 'Asia/Kolkata';
    const startParts = utcIsoToZonedParts(s.starts_at, tz);
    const endParts = utcIsoToZonedParts(s.ends_at, tz);

    let stage: typeof DEFAULT_FORM.workflow_stage = 'draft';
    if (s.session_status === 'cancelled') stage = 'cancelled';
    else if (s.session_status === 'completed') stage = 'completed';
    else if (s.status === 'published') stage = 'published';

    setForm({
      id: s.id,
      title: s.title,
      session_category:
        s.session_category ||
        (s.session_kind === 'special_live_event' ? 'college_special_event' : 'regular_training_class'),
      course_id: s.course_id || '',
      course_batch_id: s.course_batch_id || '',
      institutional_program_id: s.institutional_program_id || '',
      institution_target: s.institution_target || '',
      scheduled_date: startParts.date,
      start_time: startParts.time || '10:00',
      end_time: endParts.time || '11:30',
      timezone: tz,
      meeting_url: s.meeting_url || '',
      meeting_password: s.meeting_password || '',
      thumbnail_url: s.thumbnail_url || '',
      description: s.description || '',
      additional_instructions: s.additional_instructions || '',
      instructor_id: s.instructor_id || '',
      workflow_stage: stage,
      visibility_scope: s.visibility_scope,
      change_notes: '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelSession = async (s: LiveSessionRow) => {
    const reason = prompt('Optional cancellation reason for enrolled participants:');
    if (reason === null) return;
    setBanner(null);
    const res = await fetch('/api/live-sessions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: s.id,
        session_status: 'cancelled',
        status: 'published',
        change_notes: reason || 'Cancelled by staff',
      }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setBanner({
        text: `Session cancelled. ${data.notifiedCount || 0} active participant(s) notified.`,
        type: 'success',
      });
      await loadSessions();
    } else {
      setBanner({ text: data.message || 'Could not cancel session.', type: 'error' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this live session permanently?')) return;
    const res = await fetch(`/api/live-sessions?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const openHistory = async (s: LiveSessionRow) => {
    const res = await fetch(`/api/live-sessions?historyFor=${encodeURIComponent(s.id)}`);
    const data = await res.json();
    if (data.success) {
      setHistoryModal({ session: s, history: data.history || [] });
    }
  };

  const resolveProgramName = (s: LiveSessionRow) => {
    if (s.course_id) {
      return meta.courses.find((c) => c.id === s.course_id)?.title || 'Training Course';
    }
    if (s.institutional_program_id) {
      return (
        meta.institutionalPrograms.find((p) => p.id === s.institutional_program_id)?.title ||
        'Institutional Program'
      );
    }
    return 'Training Program';
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-brand-secondary">
            Unified Live Classes &amp; Institutional Special Events
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            {heading}
          </h1>
          <p className="text-xs text-theme-muted mt-1">{subheading}</p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-theme-muted bg-theme-surface border border-theme-border px-3 py-1.5 rounded-lg shrink-0">
          <Lock className="h-3.5 w-3.5 text-theme-link" />
          <span>Zoom URLs &amp; Passwords Protected</span>
        </div>
      </div>

      {banner && (
        <div className={banner.type === 'success' ? 'ds-alert-success' : 'ds-alert-error'}>
          {banner.text}
        </div>
      )}

      {/* Scheduling Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold font-heading text-theme-heading">
            {form.id ? 'Edit / Reschedule Live Session' : 'Schedule Live Class or Special Event'}
          </h2>
          {form.id && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setForm(DEFAULT_FORM)}
              className="text-xs"
            >
              Cancel Edit
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="ds-label">Class / Event Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. STM32 Interrupts & DMA Walkthrough"
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Session Type *</label>
            <Select
              value={form.session_category}
              onChange={(e) =>
                setForm({
                  ...form,
                  session_category: e.target.value as LiveSessionCategory,
                  course_id: '',
                  course_batch_id: '',
                  institutional_program_id: '',
                })
              }
            >
              <option value="regular_training_class">Regular Training Class</option>
              <option value="school_special_event">School Special Event</option>
              <option value="college_special_event">College Special Event</option>
            </Select>
          </div>
        </div>

        {/* Target Program & Batch */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {form.session_category === 'regular_training_class' ? (
            <>
              <div>
                <label className="ds-label">Training Course Program *</label>
                <Select
                  required
                  value={form.course_id}
                  onChange={(e) =>
                    setForm({ ...form, course_id: e.target.value, course_batch_id: '' })
                  }
                >
                  <option value="">Select training program...</option>
                  {meta.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="ds-label">
                  Batch {filteredCourseBatches.length > 0 ? '(Select Cohort)' : '(None Configured)'}
                </label>
                <Select
                  value={form.course_batch_id}
                  onChange={(e) => setForm({ ...form, course_batch_id: e.target.value })}
                  disabled={filteredCourseBatches.length === 0}
                >
                  <option value="">All Program Batches</option>
                  {filteredCourseBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batch_name || 'Batch'}
                      {b.start_date ? ` (${b.start_date})` : ''}
                    </option>
                  ))}
                </Select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="ds-label">
                  {form.session_category === 'school_special_event'
                    ? 'School Continuous Program *'
                    : 'College Continuous Program *'}
                </label>
                <Select
                  required
                  value={form.institutional_program_id}
                  onChange={(e) =>
                    setForm({ ...form, institutional_program_id: e.target.value })
                  }
                >
                  <option value="">Select institutional program...</option>
                  {filteredInstPrograms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="ds-label">Partner Institution Name (Optional)</label>
                <input
                  type="text"
                  value={form.institution_target}
                  onChange={(e) => setForm({ ...form, institution_target: e.target.value })}
                  placeholder="Optional school or college name"
                  className="ds-input"
                />
              </div>
            </>
          )}

          <div>
            <label className="ds-label">Assigned Instructor (Optional)</label>
            <Select
              value={form.instructor_id}
              onChange={(e) => setForm({ ...form, instructor_id: e.target.value })}
            >
              <option value="">Default / Assigned Lead</option>
              {meta.instructors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.full_name} ({i.email})
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Date, Start Time, End Time & Explicit Timezone */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="ds-label">Scheduled Date *</label>
            <input
              type="date"
              required
              value={form.scheduled_date}
              onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Start Time *</label>
            <input
              type="time"
              required
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">End Time *</label>
            <input
              type="time"
              required
              value={form.end_time}
              onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Timezone *</label>
            <Select
              required
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Secure Zoom URL, Passcode & Workflow Status */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label className="ds-label">
              Zoom Meeting URL {form.workflow_stage === 'published' ? '*' : '(Required before Join)'}
            </label>
            <input
              type="url"
              required={form.workflow_stage === 'published'}
              value={form.meeting_url}
              onChange={(e) => setForm({ ...form, meeting_url: e.target.value })}
              placeholder="https://us06web.zoom.us/j/1234567890"
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Meeting Password (Optional)</label>
            <input
              type="text"
              value={form.meeting_password}
              onChange={(e) => setForm({ ...form, meeting_password: e.target.value })}
              placeholder="Protected from public"
              className="ds-input font-mono"
            />
          </div>
          <div>
            <label className="ds-label">Workflow Status *</label>
            <Select
              value={form.workflow_stage}
              onChange={(e) =>
                setForm({ ...form, workflow_stage: e.target.value as typeof DEFAULT_FORM.workflow_stage })
              }
            >
              <option value="draft">Draft (No Notification)</option>
              <option value="scheduled">Scheduled (Internal)</option>
              <option value="published">Published (Notify Active Learners)</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled (Notify Participants)</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div className="space-y-3">
            <div>
              <label className="ds-label">Session Description (Optional)</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Topics covered during this live session..."
                className="ds-textarea"
              />
            </div>
            <div>
              <label className="ds-label">Additional Instructions (Shown Only to Enrolled Participants)</label>
              <input
                type="text"
                value={form.additional_instructions}
                onChange={(e) => setForm({ ...form, additional_instructions: e.target.value })}
                placeholder="e.g. Keep STM32 Nucleo board and USB cable connected before joining."
                className="ds-input"
              />
            </div>
          </div>

          <div className="space-y-3">
            {isAdmin && (
              <MediaUploadField
                label="Thumbnail Image (Optional)"
                value={form.thumbnail_url}
                onChange={(url) => setForm({ ...form, thumbnail_url: url })}
                bucket="live-session-thumbnails"
                folder="sessions"
                accept="image/*"
              />
            )}
            {form.id && (
              <div>
                <label className="ds-label">Reschedule / Audit Note (Optional)</label>
                <input
                  type="text"
                  value={form.change_notes}
                  onChange={(e) => setForm({ ...form, change_notes: e.target.value })}
                  placeholder="Reason for time change or update"
                  className="ds-input"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-theme-border">
          <Button type="submit" disabled={saving} className="gap-1.5">
            <Video className="h-4 w-4" />
            <span>{saving ? 'Saving...' : form.id ? 'Save Session Update' : 'Save Live Session'}</span>
          </Button>
        </div>
      </form>

      {/* Scheduled Sessions Table */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Session &amp; Type</th>
                <th className="py-3 px-4">Program &amp; Batch</th>
                <th className="py-3 px-4">Scheduled Time (Zone)</th>
                <th className="py-3 px-4">Workflow Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-theme-muted">
                    Loading live sessions...
                  </td>
                </tr>
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-theme-muted">
                    No live sessions scheduled yet.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => {
                  const formatted = formatSessionScheduleInZone(s.starts_at, s.ends_at, s.timezone);
                  const batchObj = s.course_batch_id
                    ? meta.courseBatches.find((b) => b.id === s.course_batch_id)
                    : null;
                  return (
                    <tr key={s.id} className="hover:bg-theme-bg/50">
                      <td className="py-3.5 px-4">
                        <span className="text-[10px] font-mono uppercase text-theme-link block">
                          {getSessionTypeLabel(s.session_category, s.session_kind)}
                        </span>
                        <span className="font-bold text-theme-heading block mt-0.5">{s.title}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-medium text-theme-heading block">
                          {resolveProgramName(s)}
                        </span>
                        {batchObj && (
                          <span className="text-[11px] font-mono text-theme-muted">
                            Batch: {batchObj.batch_name || batchObj.id}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-theme-muted">
                        {formatted ? (
                          <div>
                            <span className="text-theme-heading inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-theme-link" /> {formatted.dateLabel}
                            </span>
                            <span className="block inline-flex items-center gap-1 mt-0.5">
                              <Clock className="h-3 w-3" /> {formatted.timeLabel} ({formatted.zoneLabel})
                            </span>
                          </div>
                        ) : (
                          'Unscheduled'
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border border-theme-border bg-theme-bg text-theme-heading">
                            {s.status} &bull; {s.session_status}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openHistory(s)}
                            className="h-7 w-7 p-0 text-theme-muted hover:text-theme-heading"
                            title="Audit History"
                          >
                            <History className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(s)}
                            className="h-7 w-7 p-0 text-theme-muted hover:text-theme-heading"
                            title="Edit / Reschedule"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          {s.session_status !== 'cancelled' && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCancelSession(s)}
                              className="h-7 w-7 p-0 text-amber-500"
                              title="Cancel Session"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(s.id)}
                            className="h-7 w-7 p-0 text-red-500"
                            title="Delete Session"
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

      {/* Audit History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-[#07152B]/75 flex items-center justify-center p-4">
          <div className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between pb-2 border-b border-theme-border">
              <h3 className="text-base font-bold font-heading text-theme-heading">
                Session Audit History — {historyModal.session.title}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="text-theme-muted hover:text-theme-heading"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto text-xs">
              {historyModal.history.length === 0 ? (
                <p className="text-theme-muted">No schedule updates recorded yet.</p>
              ) : (
                historyModal.history.map((h) => (
                  <div key={h.id} className="p-3 rounded-xl border border-theme-border bg-theme-bg space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-theme-link">{h.action}</span>
                      <span className="font-mono text-[10px] text-theme-muted">
                        {new Date(h.created_at).toLocaleString('en-IN')}
                      </span>
                    </div>
                    {h.previous_starts_at && h.new_starts_at && h.previous_starts_at !== h.new_starts_at && (
                      <p className="font-mono text-[11px] text-theme-body">
                        {new Date(h.previous_starts_at).toLocaleString('en-IN')} &rarr;{' '}
                        {new Date(h.new_starts_at).toLocaleString('en-IN')}
                      </p>
                    )}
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
