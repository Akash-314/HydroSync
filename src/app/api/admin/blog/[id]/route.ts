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
      .from('blog_posts')
      .select('*')
      .or(`id.eq.${id},slug.eq.${id}`)
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, message: 'Blog post not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, post: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'content_editor']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const status = normalizeStatus(body.status, Boolean(body.is_published));
    const valError = validatePublishRequirements('blog', status, body);
    if (valError) {
      return NextResponse.json({ success: false, message: valError }, { status: 400 });
    }

    const title = optStr(body.title)!;
    const slug = optStr(body.slug) || toSlug(title);

    const { data, error } = await client
      .from('blog_posts')
      .update({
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
        published_at: status === 'published' ? (body.published_at || new Date().toISOString()) : null,
        updated_by: auth.adminUser.id,
        updated_at: new Date().toISOString(),
      })
      .or(`id.eq.${id},slug.eq.${id}`)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update',
      resourceType: 'blog_post',
      resourceId: data.id,
      details: { title: data.title, slug: data.slug, status },
    });

    try {
      revalidatePath('/blog');
      revalidatePath(`/blog/${data.slug}`);
    } catch {}

    return NextResponse.json({ success: true, post: data });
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
    const { error } = await client.from('blog_posts').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'delete',
      resourceType: 'blog_post',
      resourceId: id,
    });

    try {
      revalidatePath('/blog');
    } catch {}

    return NextResponse.json({ success: true, message: 'Blog post deleted' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
