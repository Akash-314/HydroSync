import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { optStr, optNum, toSlug, normalizeStatus } from '@/lib/cms/validators';
import type { ServiceRow } from '@/lib/supabase/types';

interface IncomingDoc {
  title?: string;
  file_url?: string;
  storage_path?: string | null;
  file_size_bytes?: number | null;
}

function sanitizeDocs(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((d, idx) => {
      const item = (d || {}) as IncomingDoc;
      const url = optStr(item.file_url);
      if (!url) return null;
      return {
        title: optStr(item.title) || `Service Brochure ${idx + 1}`,
        file_url: url,
        storage_bucket: 'service-pdfs',
        storage_path: optStr(item.storage_path),
        file_size_bytes: typeof item.file_size_bytes === 'number' ? item.file_size_bytes : null,
        display_order: idx,
      };
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);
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
    const title = optStr(body?.title);
    if (!title || title.length < 2) {
      return NextResponse.json({ success: false, message: 'Service title is required (minimum 2 characters).' }, { status: 400 });
    }

    const status = normalizeStatus(body?.status, Boolean(body?.is_active));
    const hasDocsPayload = Array.isArray(body?.documents);
    const docs = hasDocsPayload ? sanitizeDocs(body.documents) : null;

    const updatePayload: Partial<ServiceRow> = {
      title,
      category: optStr(body?.category),
      summary: optStr(body?.summary),
      detailed_scope: optStr(body?.detailed_scope),
      image_url: optStr(body?.image_url),
      display_order: optNum(body?.display_order) ?? 0,
      status,
      is_active: status === 'published',
      updated_by: auth.adminUser.id,
      updated_at: new Date().toISOString(),
    };

    if (optStr(body?.slug)) {
      updatePayload.slug = toSlug(optStr(body.slug)!);
    }
    if (docs !== null) {
      updatePayload.primary_pdf_url = docs[0]?.file_url || null;
    }

    const { data: updated, error } = await client
      .from('services')
      .update(updatePayload)
      .eq('id', id)
      .select()
      .single();

    if (error || !updated) {
      return NextResponse.json({ success: false, message: error?.message || 'Service update failed' }, { status: 400 });
    }

    let currentDocs: unknown[] = [];
    if (docs !== null) {
      await client.from('service_documents').delete().eq('service_id', id);
      if (docs.length > 0) {
        const { data: insertedDocs, error: docErr } = await client
          .from('service_documents')
          .insert(
            docs.map((d) => ({
              service_id: id,
              title: d.title,
              file_url: d.file_url,
              storage_bucket: d.storage_bucket,
              storage_path: d.storage_path,
              file_size_bytes: d.file_size_bytes,
              mime_type: 'application/pdf',
              display_order: d.display_order,
              is_published: true,
              created_by: auth.adminUser!.id,
            }))
          )
          .select();
        if (docErr) {
          return NextResponse.json({ success: false, message: docErr.message }, { status: 400 });
        }
        currentDocs = insertedDocs || [];
      }
    } else {
      const { data: existingDocs } = await client
        .from('service_documents')
        .select('*')
        .eq('service_id', id)
        .order('display_order', { ascending: true });
      currentDocs = existingDocs || [];
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update',
      entityType: 'service',
      entityId: id,
      details: { title: updated.title, status, documents_count: currentDocs.length },
    });

    try {
      revalidatePath('/services');
      revalidatePath('/');
    } catch {}

    return NextResponse.json({
      success: true,
      service: { ...updated, documents: currentDocs },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  const { error } = await client.from('services').delete().eq('id', id);
  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  await logAdminActivity({
    adminId: auth.adminUser.id,
    adminEmail: auth.adminUser.email,
    action: 'delete',
    entityType: 'service',
    entityId: id,
  });

  try {
    revalidatePath('/services');
    revalidatePath('/');
  } catch {}

  return NextResponse.json({ success: true });
}
