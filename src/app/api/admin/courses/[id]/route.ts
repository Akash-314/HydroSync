import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import {
  syncCourseToTrainingProgram,
  deleteSyncedTrainingProgram,
} from '@/lib/supabase/services/training-sync';
import type { CourseRow } from '@/lib/supabase/types';
import {
  toSlug,
  optStr,
  optNum,
  optArr,
  normalizeStatus,
  validatePublishRequirements,
} from '@/lib/cms/validators';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession();
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const { data, error } = await client
      .from('courses')
      .select('*')
      .or(`id.eq.${id},slug.eq.${id}`)
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, message: 'Course not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, course: data });
  } catch {
    return NextResponse.json({ success: false, message: 'Error loading course' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'course_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const status = normalizeStatus(body.status, Boolean(body.is_published));
    const valError = validatePublishRequirements('course', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const title = optStr(body.title)!;
    const slug = optStr(body.slug) || toSlug(title);

    const { data, error } = await client
      .from('courses')
      .update({
        title,
        slug: slug.toLowerCase(),
        category: optStr(body.category),
        level: optStr(body.level),
        duration_weeks: optNum(body.duration_weeks),
        duration_label: optStr(body.duration_label),
        learning_mode: optStr(body.learning_mode),
        price_inr: optNum(body.price_inr),
        discount_text: optStr(body.discount_text),
        short_description: optStr(body.short_description),
        overview: optStr(body.overview),
        detailed_description: optStr(body.detailed_description),
        cover_image_url: optStr(body.cover_image_url),
        eligibility: optStr(body.eligibility),
        syllabus: Array.isArray(body.syllabus) ? body.syllabus : [],
        prerequisites: optArr(body.prerequisites),
        learning_outcomes: optArr(body.learning_outcomes),
        technologies: optArr(body.technologies),
        hardware_tools: optArr(body.hardware_tools),
        instructor_info: optStr(body.instructor_info),
        certificate_info: optStr(body.certificate_info),
        featured: Boolean(body.featured),
        display_order: optNum(body.display_order) ?? 0,
        seo_title: optStr(body.seo_title),
        seo_description: optStr(body.seo_description),
        status,
        is_published: status === 'published',
        updated_by: auth.adminUser.id,
        updated_at: new Date().toISOString(),
      })
      .or(`id.eq.${id},slug.eq.${id}`)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    await syncCourseToTrainingProgram(client, data as CourseRow, auth.adminUser.id);

    revalidatePath('/courses');
    revalidatePath(`/courses/${slug}`);
    revalidatePath('/');

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update',
      entityType: 'course',
      entityId: data.id,
      details: { title, status },
    });

    return NextResponse.json({ success: true, course: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const { data: existingCourse } = await client
      .from('courses')
      .select('id, slug')
      .or(`id.eq.${id},slug.eq.${id}`)
      .maybeSingle();

    if (existingCourse?.id) {
      await deleteSyncedTrainingProgram(client, existingCourse.id);
    }

    const { error } = await client.from('courses').delete().or(`id.eq.${id},slug.eq.${id}`);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    revalidatePath('/courses');
    if (existingCourse?.slug) {
      revalidatePath(`/courses/${existingCourse.slug}`);
    }
    revalidatePath('/');

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'delete',
      entityType: 'course',
      entityId: id,
    });

    return NextResponse.json({ success: true, message: 'Course deleted successfully' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
