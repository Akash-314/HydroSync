import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import {
  toSlug,
  optStr,
  optNum,
  optArr,
  optDate,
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
      .from('internship_programs')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, programs: data || [] });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const status = normalizeStatus(body.status, Boolean(body.is_active));
    const valError = validatePublishRequirements('internship', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const title = optStr(body.title)!;
    const slug = optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`;

    const { data, error } = await client
      .from('internship_programs')
      .insert({
        title,
        slug: slug.toLowerCase(),
        category: optStr(body.category),
        domain: optStr(body.domain),
        cycle_id: optStr(body.cycle_id),
        duration: optStr(body.duration),
        mode: optStr(body.mode),
        short_description: optStr(body.short_description),
        detailed_description: optStr(body.detailed_description),
        cover_image_url: optStr(body.cover_image_url),
        eligibility: optStr(body.eligibility),
        prerequisites: optArr(body.prerequisites),
        benefits: optArr(body.benefits),
        learning_outcomes: optArr(body.learning_outcomes),
        hardware_package: optStr(body.hardware_package),
        hardware_exposure: optArr(body.hardware_exposure),
        technologies: optArr(body.technologies),
        stipend_info: optStr(body.stipend_info),
        seats_available: optNum(body.seats_available),
        application_deadline: optDate(body.application_deadline),
        applications_enabled: body.applications_enabled ?? true,
        resume_required: Boolean(body.resume_required),
        required_documents: optArr(body.required_documents),
        custom_questions: Array.isArray(body.custom_questions) ? body.custom_questions : [],
        display_order: optNum(body.display_order) ?? 0,
        status,
        is_active: status === 'published',
        created_by: auth.adminUser.id,
        updated_by: auth.adminUser.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    revalidatePath('/internships');
    revalidatePath('/apply');
    revalidatePath('/');

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'create',
      entityType: 'internship_program',
      entityId: data.id,
      details: { title, slug, status },
    });

    return NextResponse.json({ success: true, program: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
