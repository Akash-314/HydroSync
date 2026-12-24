'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Video,
  FileText,
  Edit3,
  Trash2,
  ArrowLeft,
  Lock,
  Upload,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { MediaUploadField } from '@/components/admin/cms-ui';
import type {
  ContentStatus,
  InternshipBatchRow,
  InternshipCycleRow,
  InternshipProgramRow,
  RecordedLectureRow,
} from '@/lib/supabase/types';

const DEFAULT_LECTURE_FORM = {
  title: '',
  description: '',
  internship_program_id: '',
  internship_cycle_id: '',
  internship_batch_id: '',
  thumbnail_url: '',
  video_url: '',
  resource_path: '',
  resource_title: '',
  module_number: '1',
  display_order: '0',
  status: 'draft' as ContentStatus,
};

export default function AdminInternshipLecturesPage() {
  const [lectures, setLectures] = React.useState<RecordedLectureRow[]>([]);
  const [programs, setPrograms] = React.useState<InternshipProgramRow[]>([]);
  const [batches, setBatches] = React.useState<InternshipBatchRow[]>([]);
  const [cycles, setCycles] = React.useState<InternshipCycleRow[]>([]);
  const [filterProgramId, setFilterProgramId] = React.useState('');

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [uploadingPdf, setUploadingPdf] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState(DEFAULT_LECTURE_FORM);
  const [banner, setBanner] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const url = filterProgramId
        ? `/api/admin/internships/lectures?programId=${encodeURIComponent(filterProgramId)}`
        : '/api/admin/internships/lectures';
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setLectures(data.lectures || []);
        setPrograms(data.programs || []);
        setBatches(data.batches || []);
        setCycles(data.cycles || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [filterProgramId]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const formBatches = React.useMemo(() => {
    if (!form.internship_program_id) return [];
    return batches.filter((b) => b.program_id === form.internship_program_id);
  }, [batches, form.internship_program_id]);

  const handleResourceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    setBanner(null);

    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'lecture-resources');
      fd.append('folder', form.internship_program_id || 'general');

      const res = await fetch('/api/admin/media', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data.success || !data.file?.path) {
        throw new Error(data.message || 'Resource upload failed');
      }

      setForm((prev) => ({
        ...prev,
        resource_path: data.file.path,
        resource_title: prev.resource_title || file.name,
      }));
      setBanner({
        text: 'Lecture PDF/notes uploaded securely to private lecture-resources bucket.',
        type: 'success',
      });
    } catch (err: unknown) {
      setBanner({
        text: err instanceof Error ? err.message : 'Upload failed',
        type: 'error',
      });
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);

    try {
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch('/api/admin/internships/lectures', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...form,
          module_number: Number(form.module_number) || 1,
          display_order: Number(form.display_order) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save recorded lecture.');
      }

      setBanner({
        text: editingId
          ? 'Internship lecture updated successfully.'
          : 'Internship recorded lecture created.',
        type: 'success',
      });
      setEditingId(null);
      setForm(DEFAULT_LECTURE_FORM);
      await loadData();
    } catch (err: unknown) {
      setBanner({
        text: err instanceof Error ? err.message : 'Save error',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (lec: RecordedLectureRow) => {
    setEditingId(lec.id);
    setForm({
      title: lec.title,
      description: lec.description || '',
      internship_program_id: lec.internship_program_id || '',
      internship_cycle_id: lec.internship_cycle_id || '',
      internship_batch_id: lec.internship_batch_id || '',
      thumbnail_url: lec.thumbnail_url || '',
      video_url: lec.video_url || '',
      resource_path: lec.resource_path || '',
      resource_title: lec.resource_title || '',
      module_number: lec.module_number ? String(lec.module_number) : '1',
      display_order: String(lec.display_order || 0),
      status: lec.status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this recorded lecture permanently?')) return;
    const res = await fetch(`/api/admin/internships/lectures?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      setLectures((prev) => prev.filter((l) => l.id !== id));
      setBanner({ text: 'Lecture removed.', type: 'success' });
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
            Internship Recorded Lectures ({lectures.length})
          </h1>
          <p className="text-xs text-theme-muted mt-1 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-theme-link shrink-0" />
            <span>
              Strictly accessible only to active enrolled interns in the matching program/batch. Never shown on public Live Classes.
            </span>
          </p>
        </div>
      </div>

      {banner && (
        <div className={banner.type === 'success' ? 'ds-alert-success' : 'ds-alert-error'}>
          {banner.text}
        </div>
      )}

      {/* Create / Edit Recorded Lecture Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold font-heading text-theme-heading">
            {editingId ? 'Edit Recorded Lecture' : 'Add Internship Recorded Lecture'}
          </h2>
          {editingId && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditingId(null);
                setForm(DEFAULT_LECTURE_FORM);
              }}
              className="text-xs"
            >
              Cancel Edit
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="ds-label">Lecture Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Module 01: STM32 Clock Tree & HAL Setup"
              className="ds-input"
            />
          </div>
          <div>
            <label className="ds-label">Publication Status *</label>
            <Select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as ContentStatus })}
            >
              <option value="draft">Draft (Hidden from Interns)</option>
              <option value="published">Published (Active Interns Only)</option>
              <option value="archived">Archived</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="ds-label">Internship Program *</label>
            <Select
              required
              value={form.internship_program_id}
              onChange={(e) =>
                setForm({
                  ...form,
                  internship_program_id: e.target.value,
                  internship_batch_id: '',
                })
              }
            >
              <option value="">Select internship program...</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ds-label">Specific Batch (Recommended)</label>
            <Select
              value={form.internship_batch_id}
              onChange={(e) => setForm({ ...form, internship_batch_id: e.target.value })}
              disabled={!form.internship_program_id}
            >
              <option value="">All Batches of Program</option>
              {formBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batch_name || 'Batch'}
                  {b.start_date ? ` (${b.start_date})` : ''}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ds-label">Seasonal Cycle (Optional)</label>
            <Select
              value={form.internship_cycle_id}
              onChange={(e) => setForm({ ...form, internship_cycle_id: e.target.value })}
            >
              <option value="">Auto from program/batch</option>
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <label className="ds-label">Description (Optional)</label>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Key concepts, hardware demo details, or homework references..."
            className="ds-textarea"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="ds-label">External Video URL (https://)</label>
            <input
              type="url"
              value={form.video_url}
              onChange={(e) => setForm({ ...form, video_url: e.target.value })}
              placeholder="https://youtu.be/... or https://vimeo.com/... or Google Drive video link"
              className="ds-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="ds-label">Module #</label>
              <input
                type="number"
                min={1}
                value={form.module_number}
                onChange={(e) => setForm({ ...form, module_number: e.target.value })}
                className="ds-input"
              />
            </div>
            <div>
              <label className="ds-label">Order</label>
              <input
                type="number"
                value={form.display_order}
                onChange={(e) => setForm({ ...form, display_order: e.target.value })}
                className="ds-input"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <MediaUploadField
            label="Lecture Thumbnail (Optional)"
            value={form.thumbnail_url}
            onChange={(url) => setForm({ ...form, thumbnail_url: url })}
            bucket="program-media"
            folder="internship-lectures"
            accept="image/*"
          />

          <div className="space-y-2">
            <label className="ds-label">Upload PDF or Lecture Notes (Private Bucket)</label>
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.resource_title}
                  onChange={(e) => setForm({ ...form, resource_title: e.target.value })}
                  placeholder="Notes title (e.g. Week 1 Slides & Pinout PDF)"
                  className="ds-input flex-1"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs font-semibold cursor-pointer hover:border-theme-link shrink-0">
                  {uploadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  <span>{uploadingPdf ? 'Uploading...' : 'Upload File'}</span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.zip,.txt"
                    className="hidden"
                    onChange={handleResourceUpload}
                  />
                </label>
              </div>
              {form.resource_path && (
                <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center justify-between gap-2 bg-theme-bg px-2.5 py-1.5 rounded border border-theme-border">
                  <span className="truncate">Private Path: {form.resource_path}</span>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, resource_path: '', resource_title: '' })}
                    className="text-red-500 font-sans text-xs shrink-0"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-theme-border">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : editingId ? 'Update Recorded Lecture' : 'Create Recorded Lecture'}
          </Button>
        </div>
      </form>

      {/* Filter + Lectures Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-sm font-bold text-theme-heading">Saved Internship Recordings</h2>
          <Select
            value={filterProgramId}
            onChange={(e) => setFilterProgramId(e.target.value)}
            className="w-64 text-xs"
          >
            <option value="">All Internship Programs</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </Select>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Module &amp; Title</th>
                  <th className="py-3 px-4">Program &amp; Batch</th>
                  <th className="py-3 px-4">Video &amp; Notes</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-border/60">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-theme-muted">
                      Loading recorded lectures...
                    </td>
                  </tr>
                ) : lectures.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-theme-muted">
                      No internship recorded lectures created yet.
                    </td>
                  </tr>
                ) : (
                  lectures.map((lec) => {
                    const prog = programs.find((p) => p.id === lec.internship_program_id);
                    const batch = batches.find((b) => b.id === lec.internship_batch_id);
                    return (
                      <tr key={lec.id} className="hover:bg-theme-bg/50">
                        <td className="py-3.5 px-4">
                          <span className="text-[10px] font-mono text-theme-link block">
                            Module {lec.module_number || 1} &bull; Order {lec.display_order}
                          </span>
                          <span className="font-bold text-theme-heading block">{lec.title}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-medium text-theme-heading block">
                            {prog?.title || lec.internship_program_id}
                          </span>
                          <span className="text-[11px] font-mono text-theme-muted">
                            {batch ? `Batch: ${batch.batch_name || batch.id}` : 'All Program Batches'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap gap-2">
                            {lec.video_url && (
                              <a
                                href={lec.video_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-theme-link hover:underline"
                              >
                                <Video className="h-3.5 w-3.5" />
                                <span>Video</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {lec.resource_path && (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                <FileText className="h-3.5 w-3.5" />
                                <span>{lec.resource_title || 'PDF Attached'}</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border bg-theme-bg border-theme-border text-theme-heading">
                            {lec.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(lec)}
                              className="h-7 w-7 p-0 text-theme-muted hover:text-theme-heading"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(lec.id)}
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
      </div>
    </div>
  );
}
