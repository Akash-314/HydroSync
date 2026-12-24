'use client';

import * as React from 'react';
import { CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { CourseBatchRow, CourseRow } from '@/lib/supabase/types';

export function CourseEnquiryForm({
  courses = [],
  batches = [],
  selectedCourseTitle,
  onSelectCourseTitle,
  selectedBatchId,
  onSelectBatchId,
  lockCourse = false,
}: {
  courses?: CourseRow[];
  batches?: CourseBatchRow[];
  selectedCourseTitle: string;
  onSelectCourseTitle?: (title: string) => void;
  selectedBatchId?: string;
  onSelectBatchId?: (batchId: string) => void;
  lockCourse?: boolean;
}) {
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [college, setCollege] = React.useState('');
  const [learningMode, setLearningMode] = React.useState<'Hybrid' | 'Online Live' | 'Hands-on Classroom'>('Hybrid');
  const [message, setMessage] = React.useState('');
  const [consent, setConsent] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [submittedRef, setSubmittedRef] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);

  const activeCourse = React.useMemo(
    () => courses.find((c) => c.title === selectedCourseTitle) || null,
    [courses, selectedCourseTitle]
  );

  const openBatchesForCourse = React.useMemo(() => {
    if (!activeCourse) return [];
    return batches.filter((b) => b.course_id === activeCourse.id && b.is_open);
  }, [activeCourse, batches]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    try {
      const res = await fetch('/api/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          college,
          courseOfInterest: selectedCourseTitle || 'General Course Enquiry',
          courseId: activeCourse?.id || null,
          courseBatchId: selectedBatchId || null,
          learningMode,
          message,
          consent,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Unable to submit enquiry');
      }
      setSubmittedRef(data.enquiryId || 'Submitted');
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Submission error');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="p-6 rounded-xl border border-emerald-500/30 bg-emerald-500/5 text-center space-y-3">
        <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
        <h3 className="text-lg font-bold text-theme-heading">Enquiry Submitted</h3>
        <p className="text-xs text-theme-muted max-w-md mx-auto leading-relaxed">
          Reference ID: <span className="font-mono font-semibold text-theme-heading">{submittedRef}</span>. Submitting an enquiry records your interest; active course enrollment is confirmed only after academic review.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => setSubmittedRef(null)}>
          Send Another Enquiry
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-500 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-theme-heading mb-1">Full Name *</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="ds-input"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-theme-heading mb-1">Email *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="ds-input"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-theme-heading mb-1">Phone *</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="ds-input"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-theme-heading mb-1">College / Organization *</label>
          <input
            type="text"
            required
            value={college}
            onChange={(e) => setCollege(e.target.value)}
            className="ds-input"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-theme-heading mb-1">Course of Interest *</label>
          {courses.length > 0 && !lockCourse ? (
            <Select
              required
              value={selectedCourseTitle}
              onChange={(e) => {
                onSelectCourseTitle?.(e.target.value);
                onSelectBatchId?.('');
              }}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.title}>
                  {c.title}
                </option>
              ))}
            </Select>
          ) : (
            <input
              type="text"
              required
              readOnly={lockCourse}
              value={selectedCourseTitle}
              onChange={(e) => onSelectCourseTitle?.(e.target.value)}
              placeholder="e.g. Embedded Systems / IoT"
              className="ds-input"
            />
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-theme-heading mb-1">Preferred Mode *</label>
          <Select
            value={learningMode}
            onChange={(e) => setLearningMode(e.target.value as 'Hybrid' | 'Online Live' | 'Hands-on Classroom')}
          >
            <option value="Hybrid">Hybrid</option>
            <option value="Online Live">Online Live</option>
            <option value="Hands-on Classroom">Hands-on Classroom</option>
          </Select>
        </div>
      </div>

      {openBatchesForCourse.length > 0 && (
        <div>
          <label className="block text-xs font-medium text-theme-heading mb-1">Preferred Intake Batch (Optional)</label>
          <Select
            value={selectedBatchId || ''}
            onChange={(e) => onSelectBatchId?.(e.target.value)}
          >
            <option value="">Any upcoming open batch</option>
            {openBatchesForCourse.map((b) => (
              <option key={b.id} value={b.id}>
                {[
                  b.batch_name || 'Scheduled Batch',
                  b.start_date ? `Starts ${b.start_date}` : null,
                  b.schedule,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-theme-heading mb-1">Questions / Message (Optional)</label>
        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us your background or questions..."
          className="ds-textarea"
        />
      </div>

      <label className="flex items-start gap-2.5 text-xs text-theme-muted cursor-pointer">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 rounded border-theme-border"
        />
        <span>I consent to receive course syllabus and schedule details from HydroSync Innovations LLP.</span>
      </label>

      <Button type="submit" disabled={submitting} size="lg" className="w-full sm:w-auto gap-2">
        <span>{submitting ? 'Submitting...' : 'Submit Course Enquiry'}</span>
        <ArrowRight className="h-4 w-4" />
      </Button>
    </form>
  );
}
