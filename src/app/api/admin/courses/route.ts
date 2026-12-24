import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { syncCourseToTrainingProgram } from '@/lib/supabase/services/training-sync';
import type { CourseRow } from '@/lib/supabase/types';
import {
  toSlug,
  optStr,
  optNum,
  optArr,
  normalizeStatus,
  validatePublishRequirements,
} from '@/lib/cms/validators';

export async function GET() {
  const auth = await verifyAdminSession();
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();
  try {
    const { data, error } = await client
      .from('courses')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, courses: data || [] });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'course_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const status = normalizeStatus(body.status, Boolean(body.is_published));
    const valError = validatePublishRequirements('course', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const title = optStr(body.title)!;
    const slug = optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`;

    const { data, error } = await client
      .from('courses')
      .insert({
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
        created_by: auth.adminUser.id,
        updated_by: auth.adminUser.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    await syncCourseToTrainingProgram(client, data as CourseRow, auth.adminUser.id);

    revalidatePath('/courses');
    revalidatePath('/');

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'create',
      entityType: 'course',
      entityId: data.id,
      details: { title, slug, status },
    });

    return NextResponse.json({ success: true, course: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
