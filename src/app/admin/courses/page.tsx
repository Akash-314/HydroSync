import * as React from 'react';
import Link from 'next/link';
import {
  GraduationCap,
  PlusCircle,
  Search,
  Edit3,
  Calendar,
  Eye,
  CheckCircle2,
  Clock,
  Layers,
  IndianRupee,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getAdminDbClient, requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import type { CourseRow } from '@/lib/supabase/types';

export const dynamic = 'force-dynamic';

async function fetchAdminCoursesWithBatches(): Promise<{
  courses: CourseRow[];
  batchStats: Record<string, { total: number; open: number }>;
}> {
  const client = await getAdminDbClient();

  try {
    const [{ data: courses }, { data: batches }] = await Promise.all([
      client
        .from('courses')
        .select('*')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false }),
      client.from('course_batches').select('course_id, is_open'),
    ]);

    const batchStats: Record<string, { total: number; open: number }> = {};
    for (const b of batches || []) {
      if (!b.course_id) continue;
      if (!batchStats[b.course_id]) batchStats[b.course_id] = { total: 0, open: 0 };
      batchStats[b.course_id].total += 1;
      if (b.is_open) batchStats[b.course_id].open += 1;
    }

    return {
      courses: (courses || []) as CourseRow[],
      batchStats,
    };
  } catch {
    return { courses: [], batchStats: {} };
  }
}

export default async function AdminCoursesPage() {
  await requireAdminOrRedirect('/admin/courses');
  const { courses, batchStats } = await fetchAdminCoursesWithBatches();

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-brand-secondary">
            Curriculum Administration
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            Course Management ({courses.length})
          </h1>
          <p className="text-xs text-theme-muted mt-1">
            Create, edit syllabi, set learning fees, and configure enrollment batches.
          </p>
        </div>

        <Link href="/admin/courses/new">
          <Button className="gap-2 text-xs">
            <PlusCircle className="h-4 w-4" />
            <span>Add New Course</span>
          </Button>
        </Link>
      </div>

      {/* Courses Table / List */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Course Title &amp; Category</th>
                <th className="py-3 px-4">Level &amp; Duration</th>
                <th className="py-3 px-4">Batches</th>
                <th className="py-3 px-4">Fee (INR)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-border/60">
              {courses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-theme-muted">
                    No courses yet. Click &ldquo;Add New Course&rdquo; to create your first course draft or published listing.
                  </td>
                </tr>
              ) : courses.map((course) => (
                <tr
                  key={course.id || course.slug}
                  className="hover:bg-theme-bg/50 transition-colors group"
                >
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <GraduationCap className="h-4 w-4" />
                      </div>
                      <div>
                        <span className="font-bold text-theme-heading text-sm group-hover:text-brand-secondary transition-colors block">
                          {course.title}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          {course.category && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-brand-light-bg text-brand-secondary border border-brand-secondary/20">
                              {course.category}
                            </span>
                          )}
                          <span className="font-mono text-[10px] text-theme-muted">
                            /{course.slug}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-theme-muted">
                    <div className="flex flex-col">
                      {course.level && <span className="font-semibold text-theme-heading">{course.level}</span>}
                      <span className="text-[11px]">
                        {course.duration_label || (course.duration_weeks ? `${course.duration_weeks} Weeks` : '—')}
                      </span>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-theme-muted">
                    {(() => {
                      const st = batchStats[course.id] || { total: 0, open: 0 };
                      return st.total > 0 ? (
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-theme-bg border border-theme-border text-theme-heading">
                            {st.total} Total
                          </span>
                          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                            {st.open} Open
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-theme-muted">None</span>
                      );
                    })()}
                  </td>

                  <td className="py-3.5 px-4 font-bold text-theme-heading font-mono">
                    {course.price_inr !== null && course.price_inr !== undefined
                      ? `₹${Number(course.price_inr).toLocaleString('en-IN')}`
                      : '—'}
                  </td>

                  <td className="py-3.5 px-4">
                    {course.status === 'published' || (course.is_published && course.status !== 'archived') ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Published</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                        <Clock className="h-3 w-3" />
                        <span>{course.status || 'Draft'}</span>
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link href={`/courses/${course.slug}`} target="_blank">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-theme-muted hover:text-theme-heading"
                          title="Preview on Public Site"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </Link>

                      <Link href={`/admin/courses/${course.id || course.slug}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 text-xs h-8"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit &amp; Batches</span>
                        </Button>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
