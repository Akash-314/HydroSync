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
      .from('blog_posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, posts: data || [] });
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
    const valError = validatePublishRequirements('blog', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const title = optStr(body.title)!;
    const slug = optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`;

    const { data, error } = await client
      .from('blog_posts')
      .insert({
        title,
        slug: slug.toLowerCase(),
        excerpt: optStr(body.excerpt),
        content: optStr(body.content),
        cover_image_url: optStr(body.cover_image_url),
        author_name: optStr(body.author_name),
        category: optStr(body.category),
        tags: optArr(body.tags),
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
        read_time_minutes: optNum(body.read_time_minutes),
        seo_title: optStr(body.seo_title),
        seo_description: optStr(body.seo_description),
        status,
        is_published: status === 'published',
        published_at: status === 'published' ? new Date().toISOString() : null,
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
      resourceType: 'blog_post',
      resourceId: data.id,
      details: { title: data.title, slug: data.slug, status },
    });

    try {
      revalidatePath('/blog');
    } catch {}

    return NextResponse.json({ success: true, post: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
