import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { optStr, optNum, toSlug, normalizeStatus } from '@/lib/cms/validators';

interface IncomingDoc {
  id?: string;
  title?: string;
  file_url?: string;
  storage_path?: string | null;
  file_size_bytes?: number | null;
}

function sanitizeDocs(raw: unknown): Array<{
  title: string;
  file_url: string;
  storage_bucket: string;
  storage_path: string | null;
  file_size_bytes: number | null;
  display_order: number;
}> {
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

export async function GET() {
  const auth = await verifyAdminSession();
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();

  try {
    const [{ data: services, error }, { data: documents }] = await Promise.all([
      client
        .from('services')
        .select('*')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false }),
      client
        .from('service_documents')
        .select('*')
        .order('display_order', { ascending: true }),
    ]);

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    const docMap = new Map<string, typeof documents>();
    for (const doc of documents || []) {
      const list = docMap.get(doc.service_id) || [];
      list.push(doc);
      docMap.set(doc.service_id, list);
    }

    const enriched = (services || []).map((svc) => ({
      ...svc,
      documents: docMap.get(svc.id) || [],
    }));

    return NextResponse.json({ success: true, services: enriched });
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
    const title = optStr(body?.title);
    if (!title || title.length < 2) {
      return NextResponse.json({ success: false, message: 'Service title is required (minimum 2 characters).' }, { status: 400 });
    }

    const baseSlug = optStr(body?.slug) || toSlug(title) || `service-${Date.now()}`;
    const status = normalizeStatus(body?.status, Boolean(body?.is_active));
    const docs = sanitizeDocs(body?.documents);
    const primaryPdfUrl = docs[0]?.file_url || optStr(body?.primary_pdf_url);

    const { data: created, error } = await client
      .from('services')
      .insert({
        title,
        slug: baseSlug,
        category: optStr(body?.category),
        summary: optStr(body?.summary),
        detailed_scope: optStr(body?.detailed_scope),
        image_url: optStr(body?.image_url),
        primary_pdf_url: primaryPdfUrl,
        display_order: optNum(body?.display_order) ?? 0,
        status,
        is_active: status === 'published',
        created_by: auth.adminUser.id,
        updated_by: auth.adminUser.id,
      })
      .select()
      .single();

    if (error || !created) {
      return NextResponse.json({ success: false, message: error?.message || 'Could not create service' }, { status: 400 });
    }

    let attachedDocs: unknown[] = [];
    if (docs.length > 0) {
      const { data: insertedDocs, error: docErr } = await client
        .from('service_documents')
        .insert(
          docs.map((d) => ({
            service_id: created.id,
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
      attachedDocs = insertedDocs || [];
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'create',
      entityType: 'service',
      entityId: created.id,
      details: { title: created.title, documents_count: docs.length, status },
    });

    try {
      revalidatePath('/services');
      revalidatePath('/');
    } catch {}

    return NextResponse.json({
      success: true,
      service: { ...created, documents: attachedDocs },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Server error';
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
