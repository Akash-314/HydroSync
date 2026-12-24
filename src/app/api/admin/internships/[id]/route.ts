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
      .from('internship_programs')
      .select('*')
      .or(`id.eq.${id},slug.eq.${id}`)
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, message: 'Program not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, program: data });
  } catch {
    return NextResponse.json({ success: false, message: 'Error loading program' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const status = normalizeStatus(body.status, Boolean(body.is_active));
    const valError = validatePublishRequirements('internship', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const title = optStr(body.title)!;
    const slug = optStr(body.slug) || toSlug(title);

    const { data, error } = await client
      .from('internship_programs')
      .update({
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
        updated_by: auth.adminUser.id,
        updated_at: new Date().toISOString(),
      })
      .or(`id.eq.${id},slug.eq.${id}`)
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
      action: 'update',
      entityType: 'internship_program',
      entityId: data.id,
      details: { title, status },
    });

    return NextResponse.json({ success: true, program: data });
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
    const { error } = await client.from('internship_programs').delete().or(`id.eq.${id},slug.eq.${id}`);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    revalidatePath('/internships');
    revalidatePath('/apply');
    revalidatePath('/');

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'delete',
      entityType: 'internship_program',
      entityId: id,
    });

    return NextResponse.json({ success: true, message: 'Internship program deleted successfully' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
