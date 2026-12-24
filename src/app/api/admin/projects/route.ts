import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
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
      .from('projects')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, projects: data || [] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'content_editor']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const status = normalizeStatus(body.status, Boolean(body.is_published));
    const valError = validatePublishRequirements('project', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const title = optStr(body.title)!;
    const slug = optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`;

    const { data, error } = await client
      .from('projects')
      .insert({
        title,
        slug: slug.toLowerCase(),
        category: optStr(body.category),
        client_type: optStr(body.client_type),
        problem_statement: optStr(body.problem_statement),
        technical_solution: optStr(body.technical_solution),
        stack: optArr(body.stack),
        features: optArr(body.features),
        outcomes: optArr(body.outcomes),
        images: optArr(body.images),
        metrics: body.metrics && typeof body.metrics === 'object' ? body.metrics : {},
        image_url: optStr(body.image_url),
        github_url: optStr(body.github_url),
        documentation_url: optStr(body.documentation_url),
        featured: Boolean(body.featured),
        status,
        is_published: status === 'published',
        display_order: optNum(body.display_order) ?? 0,
        created_by: auth.adminUser.id,
        updated_by: auth.adminUser.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'create',
      resourceType: 'project',
      resourceId: data.id,
      details: { title: data.title, slug: data.slug, status },
    });

    try {
      revalidatePath('/projects');
      revalidatePath('/');
    } catch {}

    return NextResponse.json({ success: true, project: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
