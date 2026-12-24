'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  Award,
  Users,
  Cpu,
} from 'lucide-react';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { CourseEnquiryForm } from '@/components/forms/course-enquiry-form';
import type { CourseBatchRow, CourseRow } from '@/lib/supabase/types';

interface SyllabusModule {
  module_number?: number;
  title?: string;
  description?: string;
  topics?: string[];
}

export function CourseDetailView({
  course,
  batches = [],
}: {
  course: CourseRow;
  batches?: CourseBatchRow[];
}) {
  const [selectedBatchId, setSelectedBatchId] = React.useState('');

  const durationText =
    course.duration_label || (course.duration_weeks ? `${course.duration_weeks} Weeks` : null);
  const fullDescription = course.detailed_description || course.overview || null;
  const prerequisites = (course.prerequisites || []).filter(Boolean);
  const outcomes = (course.learning_outcomes || []).filter(Boolean);
  const technologies = (course.technologies || course.hardware_tools || []).filter(Boolean);
  const syllabus: SyllabusModule[] = Array.isArray(course.syllabus)
    ? (course.syllabus as unknown as SyllabusModule[]).filter(
        (m) => m?.title || m?.description || (Array.isArray(m?.topics) && m.topics.length > 0)
      )
    : [];

  const handleEnquireBatch = (batchId?: string) => {
    if (batchId) setSelectedBatchId(batchId);
    const el = document.getElementById('course-enquiry');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="py-12 sm:py-16 lg:py-20">
      <Container className="max-w-6xl space-y-14">
        {/* Back Breadcrumb */}
        <div>
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 text-xs font-semibold text-theme-muted hover:text-theme-heading transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Courses</span>
          </Link>
        </div>

        {/* Hero / Header + Purchase Summary Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Cover & Primary Overview */}
          <div className="lg:col-span-7 space-y-6">
            {(course.category || course.level) && (
              <div className="flex flex-wrap items-center gap-2">
                {course.category && (
                  <span className="px-2.5 py-0.5 rounded text-[11px] font-mono bg-theme-link/10 text-theme-link font-medium">
                    {course.category}
                  </span>
                )}
                {course.level && (
                  <span className="px-2.5 py-0.5 rounded text-[11px] font-mono bg-theme-surface border border-theme-border text-theme-muted">
                    {course.level}
                  </span>
                )}
              </div>
            )}

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-heading text-theme-heading tracking-tight leading-tight">
              {course.title}
            </h1>

            {course.short_description && (
              <p className="text-base sm:text-lg text-theme-muted leading-relaxed">
                {course.short_description}
              </p>
            )}

            {course.cover_image_url && (
              <div className="rounded-2xl overflow-hidden border border-theme-border bg-theme-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={course.cover_image_url}
                  alt={course.title}
                  className="w-full aspect-video object-cover"
                />
              </div>
            )}
          </div>

          {/* Right: Structured Program Summary Panel */}
          <div className="lg:col-span-5 rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-5">
            {course.price_inr !== null && course.price_inr !== undefined && (
              <div className="pb-4 border-b border-theme-divider">
                <span className="text-[11px] font-mono uppercase tracking-wider text-theme-muted block">
                  Program Fee
                </span>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="text-3xl font-bold font-mono text-theme-heading">
                    ₹{Number(course.price_inr).toLocaleString('en-IN')}
                  </span>
                  {course.discount_text && (
                    <span className="text-xs font-semibold text-emerald-500">
                      {course.discount_text}
                    </span>
                  )}
                </div>
              </div>
            )}

            {(durationText ||
              course.learning_mode ||
              course.eligibility ||
              course.instructor_info ||
              course.certificate_info ||
              batches.length > 0) && (
              <dl className="space-y-3 text-xs">
                {durationText && (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-theme-muted inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-theme-link" />
                      <span>Duration</span>
                    </dt>
                    <dd className="font-semibold text-theme-heading text-right">{durationText}</dd>
                  </div>
                )}

                {course.learning_mode && (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-theme-muted inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-theme-link" />
                      <span>Learning Mode</span>
                    </dt>
                    <dd className="font-semibold text-theme-heading text-right">{course.learning_mode}</dd>
                  </div>
                )}

                {batches.length > 0 && (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-theme-muted inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-theme-link" />
                      <span>Open Batches</span>
                    </dt>
                    <dd className="font-semibold text-emerald-500 text-right">
                      {batches.length} Available
                    </dd>
                  </div>
                )}

                {course.instructor_info && (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-theme-muted inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-theme-link" />
                      <span>Instructor</span>
                    </dt>
                    <dd className="font-semibold text-theme-heading text-right">{course.instructor_info}</dd>
                  </div>
                )}

                {course.certificate_info && (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-theme-muted inline-flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 text-theme-link" />
                      <span>Certificate</span>
                    </dt>
                    <dd className="font-semibold text-theme-heading text-right">{course.certificate_info}</dd>
                  </div>
                )}

                {course.eligibility && (
                  <div className="pt-2 border-t border-theme-divider">
                    <dt className="text-theme-muted mb-1">Eligibility</dt>
                    <dd className="font-medium text-theme-heading leading-relaxed">{course.eligibility}</dd>
                  </div>
                )}
              </dl>
            )}

            <Button
              type="button"
              size="lg"
              onClick={() => handleEnquireBatch()}
              className="w-full gap-2"
            >
              <span>Enquire / Request Enrollment</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Detailed Program Scope */}
        {fullDescription && (
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-3">
            <h2 className="text-xl font-bold font-heading text-theme-heading">Course Overview</h2>
            <p className="text-sm text-theme-body leading-relaxed whitespace-pre-line">
              {fullDescription}
            </p>
          </div>
        )}

        {/* Open Batches (Hidden automatically when zero open batches exist) */}
        {batches.length > 0 && (
          <div className="space-y-5">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-theme-link">
                Upcoming Schedules
              </span>
              <h2 className="text-2xl font-bold font-heading text-theme-heading mt-0.5">
                Available Intake Batches ({batches.length})
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {batches.map((b) => {
                const seatsLeft =
                  b.capacity !== null && b.capacity > 0
                    ? Math.max(0, b.capacity - (b.seats_booked || 0))
                    : null;

                return (
                  <div
                    key={b.id}
                    className="rounded-xl border border-theme-border bg-theme-surface p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold font-heading text-theme-heading">
                          {b.batch_name || 'Upcoming Batch'}
                        </h3>
                        {b.batch_code && (
                          <span className="px-2 py-0.5 rounded bg-theme-bg border border-theme-border text-[10px] font-mono text-theme-muted">
                            {b.batch_code}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-theme-muted space-y-1">
                        {b.start_date && (
                          <p>
                            Dates: <span className="text-theme-heading font-mono">{b.start_date}</span>
                            {b.end_date ? ` → ${b.end_date}` : ''}
                          </p>
                        )}
                        {b.schedule && <p>Schedule: {b.schedule}</p>}
                        {b.learning_mode && <p>Mode: {b.learning_mode}</p>}
                        {seatsLeft !== null && (
                          <p>
                            Seats Remaining: <span className="font-mono text-theme-heading">{seatsLeft}</span> / {b.capacity}
                          </p>
                        )}
                        {b.enrollment_close_date && (
                          <p>Enquiry Deadline: {b.enrollment_close_date}</p>
                        )}
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleEnquireBatch(b.id)}
                      className="w-full text-xs gap-1"
                    >
                      <span>Select Batch &amp; Enquire</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Syllabus Modules */}
        {syllabus.length > 0 && (
          <div className="space-y-5">
            <h2 className="text-2xl font-bold font-heading text-theme-heading">Course Syllabus</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {syllabus.map((mod, idx) => (
                <div key={idx} className="rounded-xl border border-theme-border bg-theme-surface p-5 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-theme-link/10 text-theme-link">
                      Module {mod.module_number || idx + 1}
                    </span>
                    {mod.title && (
                      <h3 className="text-sm font-bold text-theme-heading">{mod.title}</h3>
                    )}
                  </div>
                  {mod.description && (
                    <p className="text-xs text-theme-muted leading-relaxed">{mod.description}</p>
                  )}
                  {Array.isArray(mod.topics) && mod.topics.length > 0 && (
                    <ul className="space-y-1 pt-1 text-xs text-theme-body">
                      {mod.topics.map((topic, tIdx) => (
                        <li key={tIdx} className="flex items-start gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{topic}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Outcomes, Prerequisites & Technologies (Hidden individually when empty) */}
        {(outcomes.length > 0 || prerequisites.length > 0 || technologies.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {outcomes.length > 0 && (
              <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-3">
                <h2 className="text-lg font-bold font-heading text-theme-heading">
                  Learning Outcomes
                </h2>
                <ul className="space-y-2 text-xs text-theme-body">
                  {outcomes.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(prerequisites.length > 0 || technologies.length > 0) && (
              <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-5">
                {prerequisites.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-lg font-bold font-heading text-theme-heading">
                      Prerequisites
                    </h2>
                    <ul className="space-y-1.5 text-xs text-theme-body list-disc pl-4">
                      {prerequisites.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {technologies.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-base font-bold font-heading text-theme-heading inline-flex items-center gap-1.5">
                      <Cpu className="h-4 w-4 text-theme-link" />
                      <span>Technologies Covered</span>
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {technologies.map((tech, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg bg-theme-bg border border-theme-border text-xs font-mono text-theme-heading"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Course Enquiry Form */}
        <div
          id="course-enquiry"
          className="rounded-2xl border border-theme-border bg-theme-surface p-8 sm:p-10 max-w-3xl mx-auto"
        >
          <div className="mb-6">
            <span className="text-xs font-mono uppercase tracking-wider text-theme-link">
              Course Registration Enquiry
            </span>
            <h2 className="text-2xl font-bold font-heading text-theme-heading mt-1">
              Enquire for {course.title}
            </h2>
            <p className="text-sm text-theme-muted mt-1">
              Submit your contact details and preferred batch to receive admissions confirmation from our team.
            </p>
          </div>

          <CourseEnquiryForm
            courses={[course]}
            batches={batches}
            selectedCourseTitle={course.title}
            selectedBatchId={selectedBatchId}
            onSelectBatchId={setSelectedBatchId}
            lockCourse={true}
          />
        </div>
      </Container>
    </div>
  );
}
