'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Trash2,
  Calendar,
  Edit3,
  Check,
  X,
  UserCheck,
  Lock,
  Unlock,
} from 'lucide-react';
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
  CourseBatchRow,
  CourseRow,
  InstructorAssignmentRow,
  InstructorRow,
} from '@/lib/supabase/types';

interface SyllabusModule {
  module_number: number;
  title: string;
  description?: string;
  topics: string[];
  resources?: string[];
}

const SUGGESTED_CATEGORIES = [
  'Embedded Systems',
  'IoT & Sensor Networks',
  'Edge AI & Machine Learning',
  'Python & Automation',
  'Robotics & Control',
  'Hardware Prototyping',
];

const EMPTY_BATCH_FORM = {
  batch_name: '',
  batch_code: '',
  start_date: '',
  end_date: '',
  schedule: '',
  learning_mode: '',
  capacity: '',
  enrollment_close_date: '',
  instructor_id: '',
  is_open: true,
};

export function CourseEditor({
  initialCourse,
  isNew = false,
}: {
  initialCourse?: Partial<CourseRow> | null;
  isNew?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [previewOpen, setPreviewOpen] = React.useState(false);

  // Status
  const [status, setStatus] = React.useState<ContentStatus>(
    initialCourse?.status || (initialCourse?.is_published ? 'published' : 'draft')
  );

  // Basic Information (Only Title is required; Slug auto-generates)
  const [title, setTitle] = React.useState(initialCourse?.title || '');
  const [slug, setSlug] = React.useState(initialCourse?.slug || '');
  const [shortDescription, setShortDescription] = React.useState(initialCourse?.short_description || '');
  const [detailedDescription, setDetailedDescription] = React.useState(
    initialCourse?.detailed_description || initialCourse?.overview || ''
  );
  const [category, setCategory] = React.useState(initialCourse?.category || '');
  const [coverImageUrl, setCoverImageUrl] = React.useState(initialCourse?.cover_image_url || '');

  // Course Details (All Optional)
  const [durationLabel, setDurationLabel] = React.useState(initialCourse?.duration_label || '');
  const [durationWeeks, setDurationWeeks] = React.useState<string>(
    initialCourse?.duration_weeks !== null && initialCourse?.duration_weeks !== undefined
      ? String(initialCourse.duration_weeks)
      : ''
  );
  const [learningMode, setLearningMode] = React.useState(initialCourse?.learning_mode || '');
  const [level, setLevel] = React.useState(initialCourse?.level || '');
  const [priceInr, setPriceInr] = React.useState<string>(
    initialCourse?.price_inr !== null && initialCourse?.price_inr !== undefined
      ? String(initialCourse.price_inr)
      : ''
  );
  const [discountText, setDiscountText] = React.useState(initialCourse?.discount_text || '');
  const [eligibility, setEligibility] = React.useState(initialCourse?.eligibility || '');
  const [prerequisites, setPrerequisites] = React.useState<string[]>(initialCourse?.prerequisites || []);
  const [outcomes, setOutcomes] = React.useState<string[]>(initialCourse?.learning_outcomes || []);
  const [technologies, setTechnologies] = React.useState<string[]>(
    initialCourse?.technologies || initialCourse?.hardware_tools || []
  );

  // Syllabus (Optional)
  const initialSyllabus: SyllabusModule[] = Array.isArray(initialCourse?.syllabus)
    ? (initialCourse.syllabus as unknown as SyllabusModule[])
    : [];
  const [syllabus, setSyllabus] = React.useState<SyllabusModule[]>(initialSyllabus);

  // Additional & SEO (All Optional)
  const [instructorInfo, setInstructorInfo] = React.useState(initialCourse?.instructor_info || '');
  const [certificateInfo, setCertificateInfo] = React.useState(initialCourse?.certificate_info || '');
  const [featured, setFeatured] = React.useState(Boolean(initialCourse?.featured));
  const [displayOrder, setDisplayOrder] = React.useState<string>(
    initialCourse?.display_order !== undefined ? String(initialCourse.display_order) : '0'
  );
  const [seoTitle, setSeoTitle] = React.useState(initialCourse?.seo_title || '');
  const [seoDescription, setSeoDescription] = React.useState(initialCourse?.seo_description || '');

  // Batches state (independent records attached to this course)
  const [batches, setBatches] = React.useState<CourseBatchRow[]>([]);
  const [newBatch, setNewBatch] = React.useState(EMPTY_BATCH_FORM);
  const [editingBatchId, setEditingBatchId] = React.useState<string | null>(null);
  const [editBatchForm, setEditBatchForm] = React.useState(EMPTY_BATCH_FORM);
  const [batchLoading, setBatchLoading] = React.useState(false);

  // Authorized Instructors & Assignments state
  const [instructors, setInstructors] = React.useState<InstructorRow[]>([]);
  const [courseAssignments, setCourseAssignments] = React.useState<InstructorAssignmentRow[]>([]);
  const [selectedInstructorId, setSelectedInstructorId] = React.useState('');
  const [assignLoading, setAssignLoading] = React.useState(false);

  const loadBatchesAndInstructors = React.useCallback(async (courseId: string) => {
    try {
      const [batchRes, instRes] = await Promise.all([
        fetch(`/api/admin/batches?type=course&parentId=${courseId}`),
        fetch('/api/admin/instructors/assignments'),
      ]);
      const [batchData, instData] = await Promise.all([batchRes.json(), instRes.json()]);
      if (batchData?.success) {
        setBatches(batchData.batches || []);
      }
      if (instData?.success) {
        setInstructors((instData.instructors || []).filter((i: InstructorRow) => i.is_active));
        setCourseAssignments(
          (instData.assignments || []).filter(
            (a: InstructorAssignmentRow) => a.program_type === 'course' && a.course_id === courseId
          )
        );
      }
    } catch {
      // ignore initial load errors
    }
  }, []);

  React.useEffect(() => {
    if (!isNew && initialCourse?.id) {
      loadBatchesAndInstructors(initialCourse.id);
    }
  }, [isNew, initialCourse?.id, loadBatchesAndInstructors]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (isNew || !slug) {
      setSlug(toSlug(val));
    }
  };

  const addSyllabusModule = () => {
    setSyllabus([
      ...syllabus,
      {
        module_number: syllabus.length + 1,
        title: '',
        description: '',
        topics: [],
        resources: [],
      },
    ]);
  };

  const submitSave = async (targetStatus: ContentStatus) => {
    if (!title.trim()) {
      setMessage({ text: 'Course Title is required.', type: 'error' });
      return;
    }

    setLoading(true);
    setMessage(null);
    setStatus(targetStatus);

    const payload = {
      title: title.trim(),
      slug: slug.trim() || toSlug(title),
      short_description: shortDescription.trim() || null,
      detailed_description: detailedDescription.trim() || null,
      overview: detailedDescription.trim() || null,
      category: category.trim() || null,
      cover_image_url: coverImageUrl.trim() || null,
      duration_label: durationLabel.trim() || null,
      duration_weeks: durationWeeks.trim() ? Number(durationWeeks) : null,
      learning_mode: learningMode.trim() || null,
      level: level.trim() || null,
      price_inr: priceInr.trim() ? Number(priceInr) : null,
      discount_text: discountText.trim() || null,
      eligibility: eligibility.trim() || null,
      prerequisites,
      learning_outcomes: outcomes,
      technologies,
      hardware_tools: technologies,
      syllabus: syllabus.filter((m) => m.title.trim() || m.description?.trim() || m.topics.length > 0),
      instructor_info: instructorInfo.trim() || null,
      certificate_info: certificateInfo.trim() || null,
      featured,
      display_order: Number(displayOrder) || 0,
      seo_title: seoTitle.trim() || null,
      seo_description: seoDescription.trim() || null,
      status: targetStatus,
      is_published: targetStatus === 'published',
    };

    try {
      const endpoint = isNew ? '/api/admin/courses' : `/api/admin/courses/${initialCourse?.id || slug}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save course.');
      }

      setMessage({
        text:
          targetStatus === 'published'
            ? 'Course published and live on the public website.'
            : targetStatus === 'archived'
              ? 'Course archived and hidden from public view.'
              : 'Course saved as draft (unpublished).',
        type: 'success',
      });

      if (isNew && data.course?.id) {
        router.push(`/admin/courses/${data.course.id}`);
      } else {
        router.refresh();
      }
    } catch (err: unknown) {
      setMessage({
        text: err instanceof Error ? err.message : 'Error saving course.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddBatch = async () => {
    if (!initialCourse?.id) return;
    setBatchLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'course',
          parent_id: initialCourse.id,
          ...newBatch,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.batch) {
        throw new Error(data.message || 'Failed to add batch.');
      }
      setBatches((prev) => [...prev, data.batch]);
      setNewBatch(EMPTY_BATCH_FORM);
      setMessage({ text: 'Course batch created and synchronized.', type: 'success' });
    } catch (err: unknown) {
      setMessage({
        text: err instanceof Error ? err.message : 'Failed to create batch.',
        type: 'error',
      });
    } finally {
      setBatchLoading(false);
    }
  };

  const handleToggleBatchEnrollment = async (batch: CourseBatchRow) => {
    setBatchLoading(true);
    setMessage(null);
    try {
      const nextOpen = !batch.is_open;
      const res = await fetch('/api/admin/batches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'course',
          id: batch.id,
          is_open: nextOpen,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not update enrollment availability.');
      }
      setBatches((prev) => prev.map((b) => (b.id === batch.id ? { ...b, is_open: nextOpen } : b)));
      setMessage({
        text: nextOpen
          ? `Enrollment enabled for ${batch.batch_name || 'batch'}.`
          : `Enrollment disabled for ${batch.batch_name || 'batch'}.`,
        type: 'success',
      });
    } catch (err: unknown) {
      setMessage({
        text: err instanceof Error ? err.message : 'Error updating batch.',
        type: 'error',
      });
    } finally {
      setBatchLoading(false);
    }
  };

  const startEditBatch = (batch: CourseBatchRow) => {
    setEditingBatchId(batch.id);
    setEditBatchForm({
      batch_name: batch.batch_name || '',
      batch_code: batch.batch_code || '',
      start_date: batch.start_date || '',
      end_date: batch.end_date || '',
      schedule: batch.schedule || '',
      learning_mode: batch.learning_mode || '',
      capacity: batch.capacity !== null && batch.capacity !== undefined ? String(batch.capacity) : '',
      enrollment_close_date: batch.enrollment_close_date || '',
      instructor_id: batch.instructor_id || '',
      is_open: batch.is_open ?? true,
    });
  };

  const handleSaveEditedBatch = async () => {
    if (!editingBatchId) return;
    setBatchLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/batches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'course',
          id: editingBatchId,
          ...editBatchForm,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.batch) {
        throw new Error(data.message || 'Failed to update batch.');
      }
      setBatches((prev) => prev.map((b) => (b.id === editingBatchId ? data.batch : b)));
      setEditingBatchId(null);
      setMessage({ text: 'Batch updated successfully.', type: 'success' });
    } catch (err: unknown) {
      setMessage({
        text: err instanceof Error ? err.message : 'Failed to update batch.',
        type: 'error',
      });
    } finally {
      setBatchLoading(false);
    }
  };

  const handleDeleteBatch = async (id: string) => {
    if (!confirm('Delete this batch permanently?')) return;
    await fetch(`/api/admin/batches?type=course&id=${id}`, { method: 'DELETE' });
    setBatches((prev) => prev.filter((b) => b.id !== id));
  };

  const handleAssignCourseInstructor = async () => {
    if (!initialCourse?.id || !selectedInstructorId) return;
    setAssignLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/instructors/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instructor_id: selectedInstructorId,
          program_type: 'course',
          program_id: initialCourse.id,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not assign instructor.');
      }
      setSelectedInstructorId('');
      await loadBatchesAndInstructors(initialCourse.id);
      setMessage({ text: 'Instructor assigned to course.', type: 'success' });
    } catch (err: unknown) {
      setMessage({
        text: err instanceof Error ? err.message : 'Assignment error.',
        type: 'error',
      });
    } finally {
      setAssignLoading(false);
    }
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    await fetch(`/api/admin/instructors/assignments?id=${assignmentId}`, { method: 'DELETE' });
    setCourseAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
  };

  const handleDeleteCourse = async () => {
    if (!initialCourse?.id) return;
    if (!confirm('Delete this course permanently?')) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/courses/${initialCourse.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message);
      router.push('/admin/courses');
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Delete failed', type: 'error' });
      setLoading(false);
    }
  };

  const resolveInstructorName = (id: string | null | undefined) => {
    if (!id) return null;
    const found = instructors.find((i) => i.id === id);
    return found ? `${found.full_name} (${found.email})` : id;
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <EditorTopBar
        backHref="/admin/courses"
        backLabel="Back to Courses"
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
          !isNew && initialCourse?.id ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDeleteCourse}
              className="text-red-500 hover:bg-red-500/10 gap-1 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          ) : null
        }
      />

      <StatusAlert message={message} />

      {/* Live Preview Panel (Conditional rendering preview matching public rules) */}
      {previewOpen && (
        <div className="rounded-2xl border-2 border-dashed border-brand-secondary/40 bg-theme-bg p-6 space-y-4">
          <div className="text-[11px] font-mono uppercase tracking-wider text-brand-secondary font-bold">
            Public Card Preview (Empty fields are omitted automatically)
          </div>
          <div className="rounded-xl border border-theme-border bg-theme-surface p-6 max-w-md space-y-3">
            {coverImageUrl && (
              <div className="aspect-video rounded-lg overflow-hidden bg-theme-bg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverImageUrl} alt={title} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {category && (
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-brand-secondary/10 text-brand-secondary">
                  {category}
                </span>
              )}
              {(durationLabel || durationWeeks) && (
                <span className="text-xs font-mono text-theme-muted">
                  {durationLabel || `${durationWeeks} Weeks`}
                </span>
              )}
              {learningMode && (
                <span className="text-xs text-theme-muted">&bull; {learningMode}</span>
              )}
            </div>
            <h3 className="text-xl font-bold font-heading text-theme-heading">
              {title || 'Untitled Course'}
            </h3>
            {shortDescription && (
              <p className="text-xs text-theme-body leading-relaxed">{shortDescription}</p>
            )}
            {priceInr && (
              <div className="text-sm font-bold font-mono text-theme-heading">
                ₹{Number(priceInr).toLocaleString('en-IN')}
                {discountText && (
                  <span className="ml-2 text-xs font-normal text-emerald-500">{discountText}</span>
                )}
              </div>
            )}
            {eligibility && (
              <div className="text-xs text-theme-muted pt-2 border-t border-theme-border/60">
                <strong className="text-theme-heading">Eligibility:</strong> {eligibility}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 1. BASIC INFORMATION */}
      <CollapsibleGroup
        title="Basic Information"
        description="Only Course Title is required to save a Draft. Everything else is optional."
        badge="Required: Title"
        defaultOpen={true}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel label="Course Title" required />
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Enter course title"
              className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-sm focus:outline-none focus:ring-2 focus:ring-theme-link/20 focus:border-brand-secondary"
            />
          </div>
          <div>
            <FieldLabel label="URL Slug" helper="Auto-generated" />
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(toSlug(e.target.value))}
              placeholder="auto-generated-from-title"
              className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs font-mono focus:outline-none focus:ring-2 focus:ring-theme-link/20 focus:border-brand-secondary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel label="Course Category" helper="Select or enter category" />
            <input
              type="text"
              list="course-categories-list"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Embedded Systems, IoT, Edge AI"
              className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs focus:outline-none focus:ring-2 focus:ring-theme-link/20 focus:border-brand-secondary"
            />
            <datalist id="course-categories-list">
              {SUGGESTED_CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <MediaUploadField
            label="Cover Image"
            value={coverImageUrl}
            onChange={setCoverImageUrl}
            bucket="program-media"
            folder="courses"
            accept="image/*"
          />
        </div>

        <div>
          <FieldLabel label="Short Description" />
          <textarea
            rows={2}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="Concise course overview (leave blank to omit)"
            className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs focus:outline-none focus:ring-2 focus:ring-theme-link/20 focus:border-brand-secondary"
          />
        </div>

        <div>
          <FieldLabel label="Detailed Description" />
          <textarea
            rows={4}
            value={detailedDescription}
            onChange={(e) => setDetailedDescription(e.target.value)}
            placeholder="Detailed program scope (leave blank if not needed)"
            className="w-full px-3.5 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs focus:outline-none focus:ring-2 focus:ring-theme-link/20 focus:border-brand-secondary"
          />
        </div>
      </CollapsibleGroup>

      {/* 2. COURSE DETAILS */}
      <CollapsibleGroup
        title="Course Details"
        description="Optional duration, learning mode, fees, eligibility, outcomes, and technologies."
        badge="All Optional"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <FieldLabel label="Duration (Text)" />
            <input
              type="text"
              value={durationLabel}
              onChange={(e) => setDurationLabel(e.target.value)}
              placeholder="e.g. 6 Weeks (48 Hours)"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Duration (Weeks Number)" />
            <input
              type="number"
              min={1}
              value={durationWeeks}
              onChange={(e) => setDurationWeeks(e.target.value)}
              placeholder="Leave blank if unset"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Learning Mode" />
            <input
              type="text"
              value={learningMode}
              onChange={(e) => setLearningMode(e.target.value)}
              placeholder="e.g. Hybrid, Online Live"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <FieldLabel label="Skill Level" />
            <input
              type="text"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              placeholder="e.g. Beginner, Intermediate"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Course Fee (INR)" />
            <input
              type="number"
              min={0}
              value={priceInr}
              onChange={(e) => setPriceInr(e.target.value)}
              placeholder="Leave blank if hidden"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Discount / Scholarship Note" />
            <input
              type="text"
              value={discountText}
              onChange={(e) => setDiscountText(e.target.value)}
              placeholder="e.g. Early Bird 10% Off"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
            />
          </div>
        </div>

        <div>
          <FieldLabel label="Eligibility" />
          <input
            type="text"
            value={eligibility}
            onChange={(e) => setEligibility(e.target.value)}
            placeholder="Leave blank to hide Eligibility publicly"
            className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-theme-heading text-xs"
          />
        </div>

        <StringListInput
          label="Prerequisites"
          items={prerequisites}
          onChange={setPrerequisites}
          placeholder="Add prerequisite (leave empty if none)"
        />

        <StringListInput
          label="Learning Outcomes"
          items={outcomes}
          onChange={setOutcomes}
          placeholder="Add learning outcome"
        />

        <StringListInput
          label="Technologies Covered"
          items={technologies}
          onChange={setTechnologies}
          placeholder="e.g. STM32, FreeRTOS, LoRaWAN"
        />
      </CollapsibleGroup>

      {/* 3. SYLLABUS */}
      <CollapsibleGroup
        title="Syllabus Modules"
        description="Add curriculum modules, descriptions, topics, and resource notes. Leave empty to omit."
        badge={`${syllabus.length} Modules`}
      >
        <div className="space-y-4">
          {syllabus.map((mod, mIdx) => (
            <div key={mIdx} className="p-4 rounded-xl border border-theme-border bg-theme-bg space-y-3">
              <div className="flex items-center justify-between gap-3">
                <input
                  type="text"
                  value={mod.title}
                  onChange={(e) => {
                    const next = [...syllabus];
                    next[mIdx] = { ...next[mIdx], title: e.target.value };
                    setSyllabus(next);
                  }}
                  placeholder={`Module ${mIdx + 1} Title (optional)`}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs font-semibold text-theme-heading"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSyllabus(syllabus.filter((_, i) => i !== mIdx))}
                  className="text-red-500 h-8 w-8 p-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <textarea
                rows={2}
                value={mod.description || ''}
                onChange={(e) => {
                  const next = [...syllabus];
                  next[mIdx] = { ...next[mIdx], description: e.target.value };
                  setSyllabus(next);
                }}
                placeholder="Module description (optional)"
                className="w-full px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs text-theme-body"
              />
              <StringListInput
                label="Module Topics"
                items={mod.topics || []}
                onChange={(topics) => {
                  const next = [...syllabus];
                  next[mIdx] = { ...next[mIdx], topics };
                  setSyllabus(next);
                }}
                placeholder="Add topic"
              />
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={addSyllabusModule} className="gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            <span>Add Syllabus Module</span>
          </Button>
        </div>
      </CollapsibleGroup>

      {/* 4. INDEPENDENT COURSE BATCHES */}
      <CollapsibleGroup
        title="Course Batches & Enrollment Availability"
        description={
          isNew
            ? 'Save this course first to attach multiple independent schedule batches.'
            : 'Manage multiple batches, capacity, schedules, assigned instructors, and open/closed enrollment switches.'
        }
        badge={`${batches.length} Batches`}
        defaultOpen={!isNew}
      >
        {isNew ? (
          <p className="text-xs text-theme-muted">
            Click &ldquo;Save Draft&rdquo; or &ldquo;Publish&rdquo; above first to enable batch scheduling for this course.
          </p>
        ) : (
          <div className="space-y-4">
            {batches.length > 0 && (
              <div className="space-y-3">
                {batches.map((b) => {
                  const isEditingThis = editingBatchId === b.id;
                  const assignedInstName = resolveInstructorName(b.instructor_id);

                  if (isEditingThis) {
                    return (
                      <div
                        key={b.id}
                        className="p-4 rounded-xl border border-brand-secondary/40 bg-theme-bg space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-theme-heading">
                            Edit Batch: {b.batch_name || 'Scheduled Batch'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              disabled={batchLoading}
                              onClick={handleSaveEditedBatch}
                              className="h-7 text-xs gap-1"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Save</span>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingBatchId(null)}
                              className="h-7 text-xs gap-1"
                            >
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
                            value={editBatchForm.batch_code}
                            onChange={(e) => setEditBatchForm({ ...editBatchForm, batch_code: e.target.value })}
                            placeholder="Batch Code (e.g. EMB-2026-A)"
                            className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs font-mono"
                          />
                          <input
                            type="text"
                            value={editBatchForm.learning_mode}
                            onChange={(e) => setEditBatchForm({ ...editBatchForm, learning_mode: e.target.value })}
                            placeholder="Mode (e.g. Hybrid, Online Live)"
                            className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                          />
                          <input
                            type="date"
                            value={editBatchForm.start_date}
                            onChange={(e) => setEditBatchForm({ ...editBatchForm, start_date: e.target.value })}
                            title="Start Date"
                            className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                          />
                          <input
                            type="date"
                            value={editBatchForm.end_date}
                            onChange={(e) => setEditBatchForm({ ...editBatchForm, end_date: e.target.value })}
                            title="End Date"
                            className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                          />
                          <input
                            type="date"
                            value={editBatchForm.enrollment_close_date}
                            onChange={(e) =>
                              setEditBatchForm({ ...editBatchForm, enrollment_close_date: e.target.value })
                            }
                            title="Enrollment Deadline"
                            className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                          />
                          <input
                            type="text"
                            value={editBatchForm.schedule}
                            onChange={(e) => setEditBatchForm({ ...editBatchForm, schedule: e.target.value })}
                            placeholder="Schedule (e.g. Sat-Sun 10AM-1PM)"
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
                            value={editBatchForm.instructor_id}
                            onChange={(e) => setEditBatchForm({ ...editBatchForm, instructor_id: e.target.value })}
                            className="h-8 text-xs"
                          >
                            <option value="">No Batch Instructor</option>
                            {instructors.map((inst) => (
                              <option key={inst.id} value={inst.id}>
                                {inst.full_name} ({inst.email})
                              </option>
                            ))}
                          </Select>
                        </div>

                        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editBatchForm.is_open}
                            onChange={(e) => setEditBatchForm({ ...editBatchForm, is_open: e.target.checked })}
                            className="rounded border-theme-border"
                          />
                          <span>Enrollment Open for This Batch</span>
                        </label>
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
                          {b.batch_code && (
                            <span className="px-1.5 py-0.5 rounded bg-theme-surface border border-theme-border font-mono text-[10px] text-theme-muted">
                              {b.batch_code}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              b.is_open
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                : 'bg-zinc-500/10 text-zinc-500 border-zinc-500/20'
                            }`}
                          >
                            {b.is_open ? 'Enrollment Open' : 'Enrollment Closed'}
                          </span>
                        </div>

                        <div className="text-[11px] text-theme-muted flex flex-wrap gap-3">
                          {b.start_date && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" /> {b.start_date}
                              {b.end_date ? ` → ${b.end_date}` : ''}
                            </span>
                          )}
                          {b.schedule && <span>{b.schedule}</span>}
                          {b.learning_mode && <span>Mode: {b.learning_mode}</span>}
                          {b.capacity !== null && (
                            <span>
                              Seats: {b.seats_booked || 0}/{b.capacity}
                            </span>
                          )}
                          {assignedInstName && (
                            <span className="text-theme-link font-medium">
                              Instructor: {assignedInstName}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={batchLoading}
                          onClick={() => handleToggleBatchEnrollment(b)}
                          className="h-7 px-2.5 text-[11px] gap-1"
                          title={b.is_open ? 'Disable enrollment' : 'Enable enrollment'}
                        >
                          {b.is_open ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                          <span>{b.is_open ? 'Disable' : 'Enable'}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => startEditBatch(b)}
                          className="h-7 w-7 p-0 text-theme-muted hover:text-theme-heading"
                          title="Edit Batch"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteBatch(b.id)}
                          className="text-red-500 h-7 w-7 p-0"
                          title="Delete Batch"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="p-4 rounded-xl border border-theme-border bg-theme-bg space-y-3">
              <div className="text-xs font-semibold text-theme-heading">Add New Course Batch</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newBatch.batch_name}
                  onChange={(e) => setNewBatch({ ...newBatch, batch_name: e.target.value })}
                  placeholder="Batch Name (e.g. Cohort A)"
                  className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                />
                <input
                  type="text"
                  value={newBatch.batch_code}
                  onChange={(e) => setNewBatch({ ...newBatch, batch_code: e.target.value })}
                  placeholder="Batch Code (Optional)"
                  className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs font-mono"
                />
                <input
                  type="text"
                  value={newBatch.learning_mode}
                  onChange={(e) => setNewBatch({ ...newBatch, learning_mode: e.target.value })}
                  placeholder="Batch Mode (e.g. Hybrid)"
                  className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                />
                <input
                  type="date"
                  value={newBatch.start_date}
                  onChange={(e) => setNewBatch({ ...newBatch, start_date: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                  title="Start Date (Optional)"
                />
                <input
                  type="date"
                  value={newBatch.end_date}
                  onChange={(e) => setNewBatch({ ...newBatch, end_date: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                  title="End Date (Optional)"
                />
                <input
                  type="date"
                  value={newBatch.enrollment_close_date}
                  onChange={(e) => setNewBatch({ ...newBatch, enrollment_close_date: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                  title="Enrollment Deadline (Optional)"
                />
                <input
                  type="text"
                  value={newBatch.schedule}
                  onChange={(e) => setNewBatch({ ...newBatch, schedule: e.target.value })}
                  placeholder="Schedule (e.g. Sat-Sun 10AM)"
                  className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={newBatch.capacity}
                  onChange={(e) => setNewBatch({ ...newBatch, capacity: e.target.value })}
                  placeholder="Seat Capacity"
                  className="px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs"
                />
                <Select
                  value={newBatch.instructor_id}
                  onChange={(e) => setNewBatch({ ...newBatch, instructor_id: e.target.value })}
                  className="h-8 text-xs"
                >
                  <option value="">Assign Instructor (Optional)</option>
                  {instructors.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.full_name} ({inst.email})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-theme-heading cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newBatch.is_open}
                    onChange={(e) => setNewBatch({ ...newBatch, is_open: e.target.checked })}
                    className="rounded border-theme-border"
                  />
                  <span>Enable public enrollment for this batch</span>
                </label>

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
          </div>
        )}
      </CollapsibleGroup>

      {/* 5. COURSE-LEVEL INSTRUCTOR ASSIGNMENTS */}
      {!isNew && initialCourse?.id && (
        <CollapsibleGroup
          title="Assigned Course Instructors"
          description="Assign authorized HydroSync instructors to this course (in addition to batch-specific instructors above)."
          badge={`${courseAssignments.length} Assigned`}
        >
          <div className="space-y-4">
            {courseAssignments.length > 0 && (
              <div className="space-y-2">
                {courseAssignments.map((a) => {
                  const inst = instructors.find((i) => i.id === a.instructor_id);
                  const batchObj = a.course_batch_id
                    ? batches.find((b) => b.id === a.course_batch_id)
                    : null;
                  return (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border border-theme-border bg-theme-bg text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-4 w-4 text-theme-link shrink-0" />
                        <div>
                          <span className="font-semibold text-theme-heading">
                            {inst ? `${inst.full_name} (${inst.email})` : a.instructor_id}
                          </span>
                          {batchObj ? (
                            <span className="ml-2 text-[11px] font-mono text-theme-link">
                              Batch: {batchObj.batch_name || batchObj.id}
                            </span>
                          ) : (
                            <span className="ml-2 text-[11px] font-mono text-theme-muted">
                              All Batches
                            </span>
                          )}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveAssignment(a.id)}
                        className="text-red-500 h-7 w-7 p-0"
                        title="Remove instructor assignment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <Select
                value={selectedInstructorId}
                onChange={(e) => setSelectedInstructorId(e.target.value)}
                className="flex-1 text-xs"
              >
                <option value="">Select authorized instructor to assign...</option>
                {instructors.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.full_name} ({inst.email})
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!selectedInstructorId || assignLoading}
                onClick={handleAssignCourseInstructor}
                className="gap-1.5 text-xs shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{assignLoading ? 'Assigning...' : 'Assign to Course'}</span>
              </Button>
            </div>
          </div>
        </CollapsibleGroup>
      )}

      {/* 6. ADDITIONAL & SEO */}
      <CollapsibleGroup
        title="Additional & SEO Metadata"
        description="Optional instructor details, certificate information, homepage feature toggle, and SEO tags."
        badge="Optional"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel label="Instructor Information" />
            <input
              type="text"
              value={instructorInfo}
              onChange={(e) => setInstructorInfo(e.target.value)}
              placeholder="Optional instructor name or credentials"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
          <div>
            <FieldLabel label="Certificate Information" />
            <input
              type="text"
              value={certificateInfo}
              onChange={(e) => setCertificateInfo(e.target.value)}
              placeholder="Optional certificate note"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <FieldLabel label="Display Order" />
            <input
              type="number"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer py-2">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="rounded border-theme-border"
            />
            <span>Feature on Homepage</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel label="SEO Title" />
            <input
              type="text"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              placeholder="Custom search engine title"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
          <div>
            <FieldLabel label="SEO Description" />
            <input
              type="text"
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              placeholder="Custom meta description"
              className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs"
            />
          </div>
        </div>
      </CollapsibleGroup>
    </div>
  );
}
