import * as React from 'react';
import { notFound } from 'next/navigation';
import { CourseEditor } from '@/components/admin/course-editor';
import { getAdminDbClient, requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import type { CourseRow } from '@/lib/supabase/types';

export const dynamic = 'force-dynamic';

async function fetchCourseById(id: string): Promise<CourseRow | null> {
  const client = await getAdminDbClient();

  try {
    const { data } = await client
      .from('courses')
      .select('*')
      .or(`id.eq.${id},slug.eq.${id}`)
      .single();

    return (data as CourseRow) || null;
  } catch {
    return null;
  }
}

export default async function EditCoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdminOrRedirect(`/admin/courses/${id}`);
  const course = await fetchCourseById(id);

  if (!course) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-brand-secondary">
          Course Catalog
        </span>
        <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
          Edit Course: {course.title}
        </h1>
        <p className="text-xs text-theme-muted mt-1">
          Update only the fields relevant to this course. Optional empty fields remain hidden on the public page.
        </p>
      </div>

      <CourseEditor initialCourse={course} />
    </div>
  );
}
