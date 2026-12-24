'use client';

import * as React from 'react';
import { Calendar, Bell, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { LiveSessionRow } from '@/lib/supabase/types';

interface AssignedInstProgram {
  id: string;
  title: string;
  audience: string;
}

export function InstructorSpecialEventScheduler({
  assignedPrograms,
  initialEvents = [],
}: {
  assignedPrograms: AssignedInstProgram[];
  initialEvents?: LiveSessionRow[];
}) {
  const [events, setEvents] = React.useState<LiveSessionRow[]>(initialEvents);
  const [title, setTitle] = React.useState('');
  const [programId, setProgramId] = React.useState(assignedPrograms[0]?.id || '');
  const [institutionTarget, setInstitutionTarget] = React.useState('');
  const [startsAt, setStartsAt] = React.useState('');
  const [meetingUrl, setMeetingUrl] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [banner, setBanner] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  if (assignedPrograms.length === 0) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setBanner(null);

    try {
      const res = await fetch('/api/live-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          session_kind: 'special_live_event',
          institutional_program_id: programId,
          institution_target: institutionTarget,
          starts_at: startsAt || null,
          meeting_url: meetingUrl || null,
          description: description || null,
          status: 'published',
          notify_participants: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not schedule special event.');
      }

      setEvents((prev) => [data.session, ...prev]);
      setTitle('');
      setDescription('');
      setMeetingUrl('');
      setBanner({
        text: `Special Event scheduled! ${data.notifiedCount || 0} active participant(s) notified.`,
        type: 'success',
      });
    } catch (err: unknown) {
      setBanner({ text: err instanceof Error ? err.message : 'Error', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-theme-divider">
        <div>
          <span className="ds-meta font-semibold text-theme-link inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" /> Institutional Special Events
          </span>
          <h2 className="text-lg font-bold font-heading text-theme-heading mt-0.5">
            Schedule Special Workshop or Lecture
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-theme-muted">
          <Bell className="h-3.5 w-3.5 text-theme-link" /> Notifies active enrolled participants
        </span>
      </div>

      {banner && (
        <div className={banner.type === 'success' ? 'ds-alert-success' : 'ds-alert-error'}>
          {banner.text}
        </div>
      )}

      <form onSubmit={handleCreate} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Special Event Title (e.g. Robotics Demo)"
            className="ds-input sm:col-span-2"
          />
          <Select required value={programId} onChange={(e) => setProgramId(e.target.value)}>
            {assignedPrograms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.audience})
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className="ds-input"
          />
          <input
            type="text"
            value={institutionTarget}
            onChange={(e) => setInstitutionTarget(e.target.value)}
            placeholder="Target School / College Name (Optional)"
            className="ds-input"
          />
          <input
            type="url"
            value={meetingUrl}
            onChange={(e) => setMeetingUrl(e.target.value)}
            placeholder="Live Join URL (Optional)"
            className="ds-input"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Event description or lab requirements..."
            className="ds-input flex-1"
          />
          <Button type="submit" disabled={submitting} size="sm" className="gap-1.5 shrink-0">
            <Plus className="h-3.5 w-3.5" />
            <span>{submitting ? 'Scheduling...' : 'Schedule & Notify'}</span>
          </Button>
        </div>
      </form>

      {events.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-theme-divider">
          <span className="text-xs font-semibold text-theme-heading block">
            Your Scheduled Special Events ({events.length})
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {events.map((ev) => (
              <div key={ev.id} className="p-3 rounded-xl border border-theme-border bg-theme-bg space-y-1">
                <span className="font-bold text-theme-heading block">{ev.title}</span>
                {ev.starts_at && (
                  <span className="text-[11px] font-mono text-theme-link block">
                    {new Date(ev.starts_at).toLocaleString('en-IN')}
                  </span>
                )}
                {ev.institution_target && (
                  <span className="text-[11px] text-theme-muted block">{ev.institution_target}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
