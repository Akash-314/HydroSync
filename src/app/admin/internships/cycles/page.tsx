'use client';

import * as React from 'react';
import Link from 'next/link';
import { Calendar, PlusCircle, Edit3, Trash2, Sun, Snowflake, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { InternshipCycleRow } from '@/lib/supabase/types';

interface ProgramMini {
  id: string;
  title: string;
  cycle_id: string | null;
  status: string;
}

const DEFAULT_FORM = {
  name: '',
  slug: '',
  season: 'summer' as InternshipCycleRow['season'],
  cycle_year: String(new Date().getFullYear()),
  description: '',
  application_open_date: '',
  application_close_date: '',
  start_date: '',
  end_date: '',
  status: 'draft' as InternshipCycleRow['status'],
  display_order: '0',
};

export default function AdminInternshipCyclesPage() {
  const [cycles, setCycles] = React.useState<InternshipCycleRow[]>([]);
  const [programs, setPrograms] = React.useState<ProgramMini[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState(DEFAULT_FORM);
  const [banner, setBanner] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadCycles = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/internships/cycles');
      const data = await res.json();
      if (data.success) {
        setCycles(data.cycles || []);
        setPrograms(data.programs || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadCycles();
  }, [loadCycles]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);

    try {
      const url = editingId
        ? `/api/admin/internships/cycles/${editingId}`
        : '/api/admin/internships/cycles';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          cycle_year: Number(form.cycle_year),
          display_order: Number(form.display_order) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not save internship cycle.');
      }

      setBanner({
        text: editingId
          ? 'Seasonal internship cycle updated successfully.'
          : 'Seasonal internship cycle created successfully.',
        type: 'success',
      });
      setEditingId(null);
      setForm(DEFAULT_FORM);
      await loadCycles();
    } catch (err: unknown) {
      setBanner({
        text: err instanceof Error ? err.message : 'Save error',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (cycle: InternshipCycleRow) => {
    setEditingId(cycle.id);
    setForm({
      name: cycle.name,
      slug: cycle.slug,
      season: cycle.season,
      cycle_year: String(cycle.cycle_year),
      description: cycle.description || '',
      application_open_date: cycle.application_open_date || '',
      application_close_date: cycle.application_close_date || '',
      start_date: cycle.start_date || '',
      end_date: cycle.end_date || '',
      status: cycle.status,
      display_order: String(cycle.display_order || 0),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this seasonal internship cycle? Attached programs will remain unlinked.')) return;
    const res = await fetch(`/api/admin/internships/cycles/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setCycles((prev) => prev.filter((c) => c.id !== id));
      setBanner({ text: 'Cycle deleted.', type: 'success' });
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <Link
            href="/admin/internships"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-theme-muted hover:text-theme-heading mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Internship Programs</span>
          </Link>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight">
            Seasonal Internship Cycles ({cycles.length})
          </h1>
          <p className="text-xs text-theme-muted mt-1">
            Configure year-specific Summer &amp; Winter internship cycles with explicit application windows and program dates.
          </p>
        </div>

        <Link href="/admin/internships/new">
          <Button size="sm" variant="outline" className="gap-1.5 text-xs">
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Add Program Track</span>
          </Button>
        </Link>
      </div>

      {banner && (
        <div className={banner.type === 'success' ? 'ds-alert-success' : 'ds-alert-error'}>
          {banner.text}
        </div>
      )}

      {/* Cycle Create / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold font-heading text-theme-heading">
            {editingId ? 'Edit Seasonal Cycle' : 'Create Seasonal Internship Cycle'}
          </h2>
          {editingId && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditingId(null);
                setForm(DEFAULT_FORM);
              }}
              className="text-xs"
            >
              Cancel Edit
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label className="ds-label">Cycle Title *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Summer Internship 2027"
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Season *</label>
            <Select
              value={form.season}
              onChange={(e) => setForm({ ...form, season: e.target.value as InternshipCycleRow['season'] })}
            >
              <option value="summer">Summer</option>
              <option value="winter">Winter</option>
              <option value="spring">Spring</option>
              <option value="autumn">Autumn</option>
              <option value="special">Special</option>
            </Select>
          </div>
          <div>
            <label className="ds-label">Cycle Year *</label>
            <input
              type="number"
              required
              min={2024}
              max={2100}
              value={form.cycle_year}
              onChange={(e) => setForm({ ...form, cycle_year: e.target.value })}
              className="ds-input"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="ds-label">Applications Open Date</label>
            <input
              type="date"
              value={form.application_open_date}
              onChange={(e) => setForm({ ...form, application_open_date: e.target.value })}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Applications Close Date</label>
            <input
              type="date"
              value={form.application_close_date}
              onChange={(e) => setForm({ ...form, application_close_date: e.target.value })}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Internship Start Date</label>
            <input
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Internship End Date</label>
            <input
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              className="ds-input"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div className="sm:col-span-2">
            <label className="ds-label">Description (Optional)</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Seasonal cohort focus, lab location, or orientation overview"
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Cycle Status *</label>
            <Select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as InternshipCycleRow['status'] })}
            >
              <option value="draft">Draft (Hidden)</option>
              <option value="open">Open (Accepting Applications)</option>
              <option value="ongoing">Ongoing (Active Cohort)</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </Select>
          </div>
          <Button type="submit" disabled={saving} className="w-full">
            {saving ? 'Saving...' : editingId ? 'Update Cycle' : 'Create Cycle'}
          </Button>
        </div>
      </form>

      {/* Cycles List */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Cycle &amp; Season</th>
                <th className="py-3 px-4">Application Window</th>
                <th className="py-3 px-4">Program Dates</th>
                <th className="py-3 px-4">Programs</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-border/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-theme-muted">
                    Loading seasonal cycles...
                  </td>
                </tr>
              ) : cycles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-theme-muted">
                    No seasonal internship cycles created yet. Create a Summer or Winter cycle above.
                  </td>
                </tr>
              ) : (
                cycles.map((c) => {
                  const linkedPrograms = programs.filter((p) => p.cycle_id === c.id);
                  const SeasonIcon = c.season === 'winter' ? Snowflake : Sun;
                  return (
                    <tr key={c.id} className="hover:bg-theme-bg/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-theme-bg border border-theme-border flex items-center justify-center text-theme-link shrink-0">
                            <SeasonIcon className="h-4 w-4" />
                          </div>
                          <div>
                            <span className="font-bold text-theme-heading block">{c.name}</span>
                            <span className="text-[11px] font-mono uppercase text-theme-muted">
                              {c.season} &bull; {c.cycle_year}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-theme-muted">
                        {c.application_open_date || c.application_close_date
                          ? `${c.application_open_date || '—'} → ${c.application_close_date || '—'}`
                          : 'Flexible'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-theme-muted">
                        {c.start_date || c.end_date ? (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-theme-link" />
                            {c.start_date || '—'} → {c.end_date || '—'}
                          </span>
                        ) : (
                          'Not set'
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-theme-heading">
                        {linkedPrograms.length} Track{linkedPrograms.length === 1 ? '' : 's'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border bg-theme-bg border-theme-border text-theme-heading">
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(c)}
                            className="h-7 w-7 p-0 text-theme-muted hover:text-theme-heading"
                            title="Edit Cycle"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(c.id)}
                            className="h-7 w-7 p-0 text-red-500"
                            title="Delete Cycle"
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
    </div>
  );
}
