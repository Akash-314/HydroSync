import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCourseBySlug, getCourseBatches } from '@/lib/supabase/services/catalog';
import { CourseDetailView } from '@/components/public/course-detail-view';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);

  if (!course) {
    return {
      title: 'Course Not Found',
    };
  }

  return {
    title: course.seo_title || course.title,
    description:
      course.seo_description ||
      course.short_description ||
      `Explore ${course.title} offered by HydroSync Innovations LLP.`,
  };
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);

  if (!course) {
    notFound();
  }

  const batches = await getCourseBatches(course.id);

  return <CourseDetailView course={course} batches={batches} />;
}
