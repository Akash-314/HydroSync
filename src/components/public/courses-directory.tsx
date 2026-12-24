'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { CourseEnquiryForm } from '@/components/forms/course-enquiry-form';
import type { CourseRow, CourseBatchRow, FaqRow } from '@/lib/supabase/types';

export function CoursesDirectory({
  courses = [],
  batches = [],
  faqs = [],
}: {
  courses?: CourseRow[];
  batches?: CourseBatchRow[];
  faqs?: FaqRow[];
}) {
  const categories = React.useMemo(
    () =>
      Array.from(
        new Set(courses.map((c) => c.category).filter((v): v is string => Boolean(v)))
      ),
    [courses]
  );

  const [selectedCategory, setSelectedCategory] = React.useState('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [courseOfInterest, setCourseOfInterest] = React.useState(courses[0]?.title || '');
  const [selectedBatchId, setSelectedBatchId] = React.useState('');

  const filteredCourses = React.useMemo(() => {
    return courses.filter((c) => {
      const catOk = selectedCategory === 'ALL' || c.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const qOk =
        !q ||
        c.title.toLowerCase().includes(q) ||
        (c.short_description || '').toLowerCase().includes(q) ||
        (c.category || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [courses, selectedCategory, searchQuery]);

  const handleEnquireClick = (courseTitle: string) => {
    setCourseOfInterest(courseTitle);
    setSelectedBatchId('');
    const el = document.getElementById('course-enquiry');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-16">
      {courses.length === 0 ? (
        <ContentEmptyState
          eyebrow="Technical Courses"
          title="Courses Catalog Updating"
          description="Course cohorts and upcoming training batches will appear here once published by our academic team. Submit an enquiry below to request upcoming schedules."
          ctaLabel="Submit Course Enquiry"
          ctaHref="#course-enquiry"
        />
      ) : (
        <div className="space-y-8">
          {/* Search & Dynamic Category Filters */}
          {(categories.length > 0 || courses.length > 3) && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {categories.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('ALL')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      selectedCategory === 'ALL'
                        ? 'bg-brand-primary text-white border-brand-primary'
                        : 'bg-theme-surface border-theme-border text-theme-muted hover:text-theme-heading'
                    }`}
                  >
                    All ({courses.length})
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        selectedCategory === cat
                          ? 'bg-brand-primary text-white border-brand-primary'
                          : 'bg-theme-surface border-theme-border text-theme-muted hover:text-theme-heading'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              {courses.length > 3 && (
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search courses..."
                  className="h-9 px-3.5 rounded-lg border border-theme-border bg-theme-surface text-xs text-theme-body w-full md:w-64"
                />
              )}
            </div>
          )}

          {/* Published Courses Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => {
              const durationText =
                course.duration_label ||
                (course.duration_weeks ? `${course.duration_weeks} Weeks` : null);
              const courseBatchCount = batches.filter(
                (b) => b.course_id === course.id && b.is_open
              ).length;

              return (
                <div
                  key={course.id}
                  className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {course.cover_image_url && (
                      <Link href={`/courses/${course.slug}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={course.cover_image_url}
                          alt={course.title}
                          className="w-full aspect-video object-cover border-b border-theme-border"
                        />
                      </Link>
                    )}

                    <div className="p-6 space-y-3">
                      {(course.category || course.level) && (
                        <div className="flex flex-wrap gap-2">
                          {course.category && (
                            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-theme-link/10 text-theme-link">
                              {course.category}
                            </span>
                          )}
                          {course.level && (
                            <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-theme-bg border border-theme-border text-theme-muted">
                              {course.level}
                            </span>
                          )}
                        </div>
                      )}

                      <Link href={`/courses/${course.slug}`}>
                        <h3 className="text-lg font-bold font-heading text-theme-heading hover:text-theme-link transition-colors">
                          {course.title}
                        </h3>
                      </Link>

                      {(course.short_description || course.overview) && (
                        <p className="text-sm text-theme-muted leading-relaxed line-clamp-3">
                          {course.short_description || course.overview}
                        </p>
                      )}

                      {(durationText || course.learning_mode || courseBatchCount > 0) && (
                        <div className="flex flex-wrap gap-3 pt-1 text-xs text-theme-muted font-mono">
                          {durationText && <span>{durationText}</span>}
                          {course.learning_mode && <span>· {course.learning_mode}</span>}
                          {courseBatchCount > 0 && (
                            <span>
                              · {courseBatchCount} Open Batch{courseBatchCount > 1 ? 'es' : ''}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-theme-border bg-theme-bg/40 flex items-center justify-between gap-3">
                    <div>
                      {course.price_inr !== null && course.price_inr !== undefined && (
                        <div className="flex items-baseline gap-2">
                          <span className="text-base font-bold font-mono text-theme-heading">
                            ₹{Number(course.price_inr).toLocaleString('en-IN')}
                          </span>
                          {course.discount_text && (
                            <span className="text-[11px] text-emerald-500 font-medium">
                              {course.discount_text}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link href={`/courses/${course.slug}`}>
                        <Button variant="outline" size="sm" className="text-xs">
                          Details
                        </Button>
                      </Link>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleEnquireClick(course.title)}
                        className="text-xs gap-1"
                      >
                        Enquire <ArrowRight className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Published Course FAQs (Hidden cleanly if empty) */}
      {faqs.length > 0 && (
        <div className="space-y-6 pt-8 border-t border-theme-border">
          <h2 className="text-2xl font-bold font-heading text-theme-heading">
            Course Admissions FAQs
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqs.map((faq) => (
              <div key={faq.id} className="rounded-xl border border-theme-border bg-theme-surface p-5 space-y-2">
                <h3 className="text-sm font-bold text-theme-heading">{faq.question}</h3>
                <p className="text-xs text-theme-muted leading-relaxed whitespace-pre-line">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Course Enquiry Form */}
      <div id="course-enquiry" className="rounded-2xl border border-theme-border bg-theme-surface p-8 sm:p-10 max-w-3xl mx-auto">
        <div className="mb-6">
          <span className="text-xs font-mono uppercase tracking-wider text-theme-link">
            Admissions &amp; Syllabus Request
          </span>
          <h2 className="text-2xl font-bold font-heading text-theme-heading mt-1">
            Course Enquiry
          </h2>
          <p className="text-sm text-theme-muted mt-1">
            Request upcoming batch schedules, fee structure, or technical syllabus details.
          </p>
        </div>

        <CourseEnquiryForm
          courses={courses}
          batches={batches}
          selectedCourseTitle={courseOfInterest}
          onSelectCourseTitle={setCourseOfInterest}
          selectedBatchId={selectedBatchId}
          onSelectBatchId={setSelectedBatchId}
        />
      </div>
    </div>
  );
}
