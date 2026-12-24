'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, Trash2, Calendar, Sliders, Edit3, Check, X, Lock, Unlock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import {
  EditorTopBar,
  StatusAlert,
  CollapsibleGroup,
  FieldLabel,
  StringListInput,
  MediaUploadField,
} from '@/components/admin/cms-ui';
import { toSlug } from '@/lib/cms/validators';
import type {
  ContentStatus,
  InstructorRow,
  InternshipBatchRow,
  InternshipCycleRow,
  InternshipProgramRow,
} from '@/lib/supabase/types';

export function InternshipEditor({
  initialProgram,
  isNew = false,
}: {
  initialProgram?: Partial<InternshipProgramRow> | null;
  isNew?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [previewOpen, setPreviewOpen] = React.useState(false);

  const [status, setStatus] = React.useState<ContentStatus>(
    initialProgram?.status || (initialProgram?.is_active ? 'published' : 'draft')
  );

  // Basic Information (Only Title required)
  const [title, setTitle] = React.useState(initialProgram?.title || '');
  const [slug, setSlug] = React.useState(initialProgram?.slug || '');
  const [category, setCategory] = React.useState(initialProgram?.category || initialProgram?.domain || '');
  const [cycleId, setCycleId] = React.useState(initialProgram?.cycle_id || '');
  const [cycles, setCycles] = React.useState<InternshipCycleRow[]>([]);
  const [instructors, setInstructors] = React.useState<InstructorRow[]>([]);
  const [shortDescription, setShortDescription] = React.useState(initialProgram?.short_description || '');
  const [detailedDescription, setDetailedDescription] = React.useState(
    initialProgram?.detailed_description || ''
  );
  const [coverImageUrl, setCoverImageUrl] = React.useState(initialProgram?.cover_image_url || '');

  // Program Details (All Optional)
  const [duration, setDuration] = React.useState(initialProgram?.duration || '');
  const [mode, setMode] = React.useState(initialProgram?.mode || '');
  const [eligibility, setEligibility] = React.useState(initialProgram?.eligibility || '');
  const [prerequisites, setPrerequisites] = React.useState<string[]>(initialProgram?.prerequisites || []);
  const [benefits, setBenefits] = React.useState<string[]>(initialProgram?.benefits || []);
  const [skillsDeveloped, setSkillsDeveloped] = React.useState<string[]>(
    initialProgram?.learning_outcomes || []
  );
  const [hardwarePackage, setHardwarePackage] = React.useState(initialProgram?.hardware_package || '');
  const [technologies, setTechnologies] = React.useState<string[]>(
    initialProgram?.technologies || initialProgram?.hardware_exposure || []
  );
  const [stipendInfo, setStipendInfo] = React.useState(initialProgram?.stipend_info || '');
  const [seatsAvailable, setSeatsAvailable] = React.useState<string>(
    initialProgram?.seats_available !== null && initialProgram?.seats_available !== undefined
      ? String(initialProgram.seats_available)
      : ''
  );
  const [applicationDeadline, setApplicationDeadline] = React.useState(
    initialProgram?.application_deadline || ''
  );
  const [displayOrder, setDisplayOrder] = React.useState<string>(
    initialProgram?.display_order !== undefined ? String(initialProgram.display_order) : '0'
  );

  // Application Configuration
  const [applicationsEnabled, setApplicationsEnabled] = React.useState(
    initialProgram?.applications_enabled ?? true
  );
  const [resumeRequired, setResumeRequired] = React.useState(Boolean(initialProgram?.resume_required));
  const [requiredDocuments, setRequiredDocuments] = React.useState<string[]>(
    initialProgram?.required_documents || []
  );
  const [customQuestions, setCustomQuestions] = React.useState<string[]>(
    Array.isArray(initialProgram?.custom_questions)
      ? (initialProgram.custom_questions as string[])
      : []
  );

  // Batches
  const [batches, setBatches] = React.useState<InternshipBatchRow[]>([]);
  const [editingBatchId, setEditingBatchId] = React.useState<string | null>(null);
  const [newBatch, setNewBatch] = React.useState({
    batch_name: '',
    start_date: '',
    end_date: '',
    schedule: '',
    capacity: '',
    mode: '',
    cycle_id: initialProgram?.cycle_id || '',
    instructor_id: '',
    is_active: true,
  });
  const [editBatchForm, setEditBatchForm] = React.useState({
    batch_name: '',
    start_date: '',
    end_date: '',
    schedule: '',
    capacity: '',
    mode: '',
    cycle_id: '',
    instructor_id: '',
    is_active: true,
  });
  const [batchLoading, setBatchLoading] = React.useState(false);

  React.useEffect(() => {
    Promise.all([
      fetch('/api/admin/internships/cycles').then((r) => r.json()).catch(() => ({})),
      fetch('/api/admin/instructors/assignments').then((r) => r.json()).catch(() => ({})),
    ]).then(([cycleRes, instRes]) => {
      if (cycleRes?.success) setCycles(cycleRes.cycles || []);
      if (instRes?.success) {
        setInstructors((instRes.instructors || []).filter((i: InstructorRow) => i.is_active));
      }
    });

    if (!isNew && initialProgram?.id) {
      fetch(`/api/admin/batches?type=internship&parentId=${initialProgram.id}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.success) setBatches(d.batches || []);
        })
        .catch(() => {});
    }
  }, [isNew, initialProgram?.id]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (isNew || !slug) {
      setSlug(toSlug(val));
    }
  };

  const submitSave = async (targetStatus: ContentStatus) => {
    if (!title.trim()) {
      setMessage({ text: 'Internship Title is required.', type: 'error' });
      return;
    }

    setLoading(true);
    setMessage(null);
    setStatus(targetStatus);

    const payload = {
      title: title.trim(),
      slug: slug.trim() || toSlug(title),
      category: category.trim() || null,
      domain: category.trim() || null,
      cycle_id: cycleId.trim() || null,
      short_description: shortDescription.trim() || null,
      detailed_description: detailedDescription.trim() || null,
      cover_image_url: coverImageUrl.trim() || null,
      duration: duration.trim() || null,
      mode: mode.trim() || null,
      eligibility: eligibility.trim() || null,
      prerequisites,
      benefits,
      learning_outcomes: skillsDeveloped,
      hardware_package: hardwarePackage.trim() || null,
      technologies,
      hardware_exposure: technologies,
      stipend_info: stipendInfo.trim() || null,
      seats_available: seatsAvailable.trim() ? Number(seatsAvailable) : null,
      application_deadline: applicationDeadline.trim() || null,
      applications_enabled: applicationsEnabled,
      resume_required: resumeRequired,
      required_documents: requiredDocuments,
      custom_questions: customQuestions,
      display_order: Number(displayOrder) || 0,
      status: targetStatus,
      is_active: targetStatus === 'published',
    };

    try {
      const endpoint = isNew
        ? '/api/admin/internships'
        : `/api/admin/internships/${initialProgram?.id || slug}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save internship program.');
      }

      setMessage({
        text:
          targetStatus === 'published'
            ? 'Internship program published.'
            : targetStatus === 'archived'
              ? 'Internship program archived.'
              : 'Internship draft saved.',
        type: 'success',
      });

      if (isNew && data.program?.id) {
        router.push(`/admin/internships/${data.program.id}`);
      } else {
        router.refresh();
      }
    } catch (err: unknown) {
      setMessage({
        text: err instanceof Error ? err.message : 'Save error',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddBatch = async () => {
    if (!initialProgram?.id) return;
    setBatchLoading(true);
    try {
      const res = await fetch('/api/admin/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'internship',
          parent_id: initialProgram.id,
          ...newBatch,
          cycle_id: newBatch.cycle_id || cycleId || null,
        }),
      });
      const data = await res.json();
      if (data.success && data.batch) {
        setBatches((prev) => [...prev, data.batch]);
        setNewBatch({
          batch_name: '',
          start_date: '',
          end_date: '',
          schedule: '',
          capacity: '',
          mode: '',
          cycle_id: cycleId || '',
          instructor_id: '',
          is_active: true,
        });
      }
    } finally {
      setBatchLoading(false);
    }
  };

  const handleToggleBatchActive = async (batch: InternshipBatchRow) => {
    setBatchLoading(true);
    try {
      const nextActive = !batch.is_active;
      const res = await fetch('/api/admin/batches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'internship',
          id: batch.id,
          is_active: nextActive,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBatches((prev) => prev.map((b) => (b.id === batch.id ? { ...b, is_active: nextActive } : b)));
      }
    } finally {
      setBatchLoading(false);
    }
  };

  const startEditBatch = (b: InternshipBatchRow) => {
    setEditingBatchId(b.id);
    setEditBatchForm({
      batch_name: b.batch_name || '',
      start_date: b.start_date || '',
      end_date: b.end_date || '',
      schedule: b.schedule || '',
      capacity: b.capacity !== null && b.capacity !== undefined ? String(b.capacity) : '',
      mode: b.mode || '',
      cycle_id: b.cycle_id || cycleId || '',
      instructor_id: b.instructor_id || '',
      is_active: b.is_active ?? true,
    });
  };

  const handleSaveEditedBatch = async () => {
    if (!editingBatchId) return;
    setBatchLoading(true);
    try {
      const res = await fetch('/api/admin/batches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'internship',
          id: editingBatchId,
          ...editBatchForm,
        }),
      });
      const data = await res.json();
      if (data.success && data.batch) {
        setBatches((prev) => prev.map((b) => (b.id === editingBatchId ? data.batch : b)));
        setEditingBatchId(null);
      }
    } finally {
      setBatchLoading(false);
    }
  };

  const handleDeleteBatch = async (id: string) => {
    if (!confirm('Delete this batch?')) return;
    await fetch(`/api/admin/batches?type=internship&id=${id}`, { method: 'DELETE' });
    setBatches((prev) => prev.filter((b) => b.id !== id));
  };

  const handleDeleteProgram = async () => {
    if (!initialProgram?.id) return;
    if (!confirm('Delete this internship program permanently?')) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/internships/${initialProgram.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message);
      router.push('/admin/internships');
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Delete failed', type: 'error' });
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <EditorTopBar
        backHref="/admin/internships"
        backLabel="Back to Internships"
        status={status}
        onStatusChange={setStatus}
        onSaveDraft={() => submitSave('draft')}
        onPublish={() => submitSave('published')}
        onArchive={() => submitSave('archived')}
        previewOpen={previewOpen}
        onTogglePreview={() => setPreviewOpen(!previewOpen)}
        loading={loading}
        isNew={isNew}
        extraActions={
          !isNew && initialProgram?.id ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDeleteProgram}
              className="text-red-500 hover:bg-red-500/10 gap-1 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          ) : null
        }
      />

      <StatusAlert message={message} />

      {previewOpen && (
        <div className="rounded-2xl border-2 border-dashed border-brand-secondary/40 bg-theme-bg p-6 space-y-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-brand-secondary font-bold">
            Public Internship Preview (Empty sections are hidden automatically)
          </div>
          <div className="rounded-xl border border-theme-border bg-theme-surface p-6 max-w-xl space-y-3">
            {coverImageUrl && (
              <div className="aspect-video rounded-lg overflow-hidden bg-theme-bg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverImageUrl} alt={title} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="flex flex-wrap gap-2 text-xs">
              {category && (
                <span className="px-2 py-0.5 rounded bg-brand-secondary/10 text-brand-secondary font-semibold">
                  {category}
                </span>
              )}
              {duration && <span className="font-mono text-theme-muted">{duration}</span>}
              {mode && <span className="text-theme-muted">&bull; {mode}</span>}
            </div>
            <h3 className="text-xl font-bold font-heading text-theme-heading">
              {title || 'Untitled Internship'}
            </h3>
            {shortDescription && <p className="text-xs text-theme-body">{shortDescription}</p>}
            {eligibility && (
              <div className="text-xs pt-2 border-t border-theme-border/60">
                <strong className="text-theme-heading">Eligibility:</strong> {eligibility}
              </div>
            )}
            {hardwarePackage && (
              <div className="text-xs">
                <strong className="text-theme-heading">Hardware Package:</strong> {hardwarePackage}
              </div>
            )}
            {stipendInfo && (
              <div className="text-xs">
                <strong className="text-theme-heading">Stipend:</strong> {stipendInfo}
              </div>
            )}
            {skillsDeveloped.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {skillsDeveloped.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded bg-theme-bg border border-theme-border text-[11px]">
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 1. BASIC INFORMATION */}
      <CollapsibleGroup
        title="Basic Information"
        description="Only Internship Title is required to create or publish."
        badge="Required: Title"
        defaultOpen={true}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel label="Internship Title" required />
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Enter internship title"
              className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-sm"
            />
          </div>
          <div>
            <FieldLabel label="URL Slug" helper="Auto-generated" />
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(toSlug(e.target.value))}
              placeholder="auto-generated-from-title"
              className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <FieldLabel label="Category / Domain" />
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Embedded Systems, IoT, AI/ML"
              className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Seasonal Internship Cycle" helper="Summer / Winter cohort" />
            <Select
              value={cycleId}
              onChange={(e) => setCycleId(e.target.value)}
              className="text-xs"
            >
              <option value="">No specific seasonal cycle</option>
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.season} {c.cycle_year})
                </option>
              ))}
            </Select>
          </div>
          <MediaUploadField
            label="Cover Image / Thumbnail"
            value={coverImageUrl}
            onChange={setCoverImageUrl}
            bucket="program-media"
            folder="internships"
            accept="image/*"
          />
        </div>

        <div>
          <FieldLabel label="Short Description" />
          <textarea
            rows={2}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="Brief description (optional)"
            className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
          />
        </div>

        <div>
          <FieldLabel label="Detailed Description" />
          <textarea
            rows={4}
            value={detailedDescription}
            onChange={(e) => setDetailedDescription(e.target.value)}
            placeholder="Detailed overview (optional)"
            className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
          />
        </div>
      </CollapsibleGroup>

      {/* 2. PROGRAM DETAILS */}
      <CollapsibleGroup
        title="Program Details"
        description="Optional parameters. Unfilled sections are completely hidden on public pages."
        badge="All Optional"
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <FieldLabel label="Duration" />
            <input
              type="text"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g. 6 Weeks"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Available Modes" />
            <input
              type="text"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              placeholder="e.g. Hybrid, Online"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Available Seats" />
            <input
              type="number"
              min={1}
              value={seatsAvailable}
              onChange={(e) => setSeatsAvailable(e.target.value)}
              placeholder="Leave blank if unset"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Application Deadline" />
            <input
              type="date"
              value={applicationDeadline}
              onChange={(e) => setApplicationDeadline(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel label="Eligibility" />
            <input
              type="text"
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              placeholder="Leave blank to omit Eligibility"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Stipend Information" />
            <input
              type="text"
              value={stipendInfo}
              onChange={(e) => setStipendInfo(e.target.value)}
              placeholder="Leave blank if unpaid or hidden"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
        </div>

        <div>
          <FieldLabel label="Hardware Package" />
          <input
            type="text"
            value={hardwarePackage}
            onChange={(e) => setHardwarePackage(e.target.value)}
            placeholder="Leave blank to hide Hardware Package section"
            className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
          />
        </div>

        <StringListInput
          label="Prerequisites"
          items={prerequisites}
          onChange={setPrerequisites}
          placeholder="Add prerequisite"
        />

        <StringListInput
          label="Benefits"
          items={benefits}
          onChange={setBenefits}
          placeholder="Add program benefit"
        />

        <StringListInput
          label="Skills Developed"
          items={skillsDeveloped}
          onChange={setSkillsDeveloped}
          placeholder="Add skill"
        />

        <StringListInput
          label="Technologies Covered"
          items={technologies}
          onChange={setTechnologies}
          placeholder="Add technology / platform"
        />
      </CollapsibleGroup>

      {/* 3. BATCH INFORMATION */}
      <CollapsibleGroup
        title="Batch Information"
        description={
          isNew
            ? 'Save this program first to attach optional intake batches.'
            : 'Manage scheduled cohorts. Hidden automatically when empty.'
        }
        badge={`${batches.length} Batches`}
      >
        {isNew ? (
          <p className="text-xs text-theme-muted">
            Click &ldquo;Save Draft&rdquo; or &ldquo;Publish&rdquo; above first to enable batches.
          </p>
        ) : (
          <div className="space-y-4">
            {batches.map((b) => {
              const isEditingThis = editingBatchId === b.id;
              const cycleObj = b.cycle_id ? cycles.find((c) => c.id === b.cycle_id) : null;
              const instObj = b.instructor_id ? instructors.find((i) => i.id === b.instructor_id) : null;

              if (isEditingThis) {
                return (
                  <div key={b.id} className="p-4 rounded-xl border border-brand-secondary/40 bg-theme-bg space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-theme-heading">
                        Edit Batch: {b.batch_name || 'Scheduled Batch'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button type="button" size="sm" disabled={batchLoading} onClick={handleSaveEditedBatch} className="h-7 text-xs gap-1">
                          <Check className="h-3.5 w-3.5" />
                          <span>Save</span>
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setEditingBatchId(null)} className="h-7 text-xs gap-1">
                          <X className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <input
                        type="text"
                        value={editBatchForm.batch_name}
                        onChange={(e) => setEditBatchForm({ ...editBatchForm, batch_name: e.target.value })}
                        placeholder="Batch Name"
                        className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                      />
                      <input
                        type="text"
                        value={editBatchForm.mode}
                        onChange={(e) => setEditBatchForm({ ...editBatchForm, mode: e.target.value })}
                        placeholder="Mode (Hybrid / Online / Offline)"
                        className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                      />
                      <input
                        type="text"
                        value={editBatchForm.schedule}
                        onChange={(e) => setEditBatchForm({ ...editBatchForm, schedule: e.target.value })}
                        placeholder="Schedule"
                        className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                      />
                      <input
                        type="date"
                        value={editBatchForm.start_date}
                        onChange={(e) => setEditBatchForm({ ...editBatchForm, start_date: e.target.value })}
                        className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                      />
                      <input
                        type="date"
                        value={editBatchForm.end_date}
                        onChange={(e) => setEditBatchForm({ ...editBatchForm, end_date: e.target.value })}
                        className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                      />
                      <input
                        type="number"
                        min={1}
                        value={editBatchForm.capacity}
                        onChange={(e) => setEditBatchForm({ ...editBatchForm, capacity: e.target.value })}
                        placeholder="Seat Capacity"
                        className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                      />
                      <Select
                        value={editBatchForm.cycle_id}
                        onChange={(e) => setEditBatchForm({ ...editBatchForm, cycle_id: e.target.value })}
                        className="h-8 text-xs"
                      >
                        <option value="">Cycle (Optional)</option>
                        {cycles.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </Select>
                      <Select
                        value={editBatchForm.instructor_id}
                        onChange={(e) => setEditBatchForm({ ...editBatchForm, instructor_id: e.target.value })}
                        className="h-8 text-xs"
                      >
                        <option value="">Mentor / Instructor (Optional)</option>
                        {instructors.map((i) => (
                          <option key={i.id} value={i.id}>{i.full_name}</option>
                        ))}
                      </Select>
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editBatchForm.is_active}
                          onChange={(e) => setEditBatchForm({ ...editBatchForm, is_active: e.target.checked })}
                          className="rounded border-theme-border"
                        />
                        <span>Batch Active</span>
                      </label>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={b.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-theme-border bg-theme-bg text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-theme-heading">
                        {b.batch_name || 'Scheduled Batch'}
                      </span>
                      {cycleObj && (
                        <span className="px-1.5 py-0.5 rounded bg-theme-link/10 text-theme-link text-[10px] font-semibold">
                          {cycleObj.name}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          b.is_active
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                            : 'bg-zinc-500/10 text-zinc-500 border-zinc-500/20'
                        }`}
                      >
                        {b.is_active ? 'Active' : 'Closed'}
                      </span>
                    </div>
                    <span className="text-[11px] text-theme-muted flex flex-wrap gap-3">
                      {b.start_date && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {b.start_date}
                          {b.end_date ? ` → ${b.end_date}` : ''}
                        </span>
                      )}
                      {b.schedule && <span>{b.schedule}</span>}
                      {b.mode && <span>{b.mode}</span>}
                      {b.capacity !== null && <span>Seats: {b.seats_enrolled || 0}/{b.capacity}</span>}
                      {instObj && <span className="text-theme-link">Instructor: {instObj.full_name}</span>}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={batchLoading}
                      onClick={() => handleToggleBatchActive(b)}
                      className="h-7 px-2 text-[11px] gap-1"
                    >
                      {b.is_active ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      <span>{b.is_active ? 'Close' : 'Open'}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => startEditBatch(b)}
                      className="h-7 w-7 p-0 text-theme-muted hover:text-theme-heading"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteBatch(b.id)}
                      className="text-red-500 h-7 w-7 p-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-theme-border bg-theme-bg">
              <input
                type="text"
                value={newBatch.batch_name}
                onChange={(e) => setNewBatch({ ...newBatch, batch_name: e.target.value })}
                placeholder="Batch Name (e.g. Summer Batch 1)"
                className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
              />
              <input
                type="text"
                value={newBatch.mode}
                onChange={(e) => setNewBatch({ ...newBatch, mode: e.target.value })}
                placeholder="Mode (Hybrid / Online / Offline)"
                className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
              />
              <input
                type="text"
                value={newBatch.schedule}
                onChange={(e) => setNewBatch({ ...newBatch, schedule: e.target.value })}
                placeholder="Schedule (e.g. Mon-Fri 4PM)"
                className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
              />
              <input
                type="date"
                value={newBatch.start_date}
                onChange={(e) => setNewBatch({ ...newBatch, start_date: e.target.value })}
                className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                title="Start Date"
              />
              <input
                type="date"
                value={newBatch.end_date}
                onChange={(e) => setNewBatch({ ...newBatch, end_date: e.target.value })}
                className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                title="End Date"
              />
              <input
                type="number"
                min={1}
                value={newBatch.capacity}
                onChange={(e) => setNewBatch({ ...newBatch, capacity: e.target.value })}
                placeholder="Seats"
                className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
              />
              <Select
                value={newBatch.cycle_id || cycleId}
                onChange={(e) => setNewBatch({ ...newBatch, cycle_id: e.target.value })}
                className="h-8 text-xs"
              >
                <option value="">Seasonal Cycle (Optional)</option>
                {cycles.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
              <Select
                value={newBatch.instructor_id}
                onChange={(e) => setNewBatch({ ...newBatch, instructor_id: e.target.value })}
                className="h-8 text-xs"
              >
                <option value="">Mentor / Instructor (Optional)</option>
                {instructors.map((i) => (
                  <option key={i.id} value={i.id}>{i.full_name}</option>
                ))}
              </Select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={batchLoading}
                onClick={handleAddBatch}
                className="gap-1 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{batchLoading ? 'Adding...' : 'Add Batch'}</span>
              </Button>
            </div>
          </div>
        )}
      </CollapsibleGroup>

      {/* 4. APPLICATION CONFIGURATION */}
      <CollapsibleGroup
        title="Application Configuration"
        description="Enable or disable submissions, resume rules, required documents, and custom questions."
        badge="Intake Controls"
      >
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={applicationsEnabled}
              onChange={(e) => setApplicationsEnabled(e.target.checked)}
              className="rounded border-theme-border"
            />
            <span>Enable Public Applications</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={resumeRequired}
              onChange={(e) => setResumeRequired(e.target.checked)}
              className="rounded border-theme-border"
            />
            <span>Require Resume Upload</span>
          </label>

          <div className="w-28">
            <FieldLabel label="Display Order" />
            <input
              type="number"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
        </div>

        <StringListInput
          label="Required Documents"
          items={requiredDocuments}
          onChange={setRequiredDocuments}
          placeholder="e.g. College NOC, Transcript"
        />

        <StringListInput
          label="Custom Application Questions"
          items={customQuestions}
          onChange={setCustomQuestions}
          placeholder="Add optional screening question"
        />

        <div className="pt-2">
          <Link href="/admin/internships/fields">
            <Button type="button" variant="outline" size="sm" className="gap-1.5 text-xs">
              <Sliders className="h-3.5 w-3.5" />
              <span>Configure Global Application Form Fields</span>
            </Button>
          </Link>
        </div>
      </CollapsibleGroup>
    </div>
  );
}
