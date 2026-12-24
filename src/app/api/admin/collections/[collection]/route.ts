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

type CollectionKey =
  | 'services'
  | 'live_classes'
  | 'learning_resources'
  | 'careers'
  | 'certifications'
  | 'institutional_programs'
  | 'testimonials'
  | 'partners'
  | 'faqs';

const REVALIDATE_MAP: Record<CollectionKey, string[]> = {
  services: ['/services', '/'],
  live_classes: ['/live-classes', '/'],
  learning_resources: ['/blog', '/courses', '/'],
  careers: ['/careers', '/'],
  certifications: ['/certifications', '/'],
  institutional_programs: ['/for-schools', '/for-colleges', '/'],
  testimonials: ['/testimonials', '/'],
  partners: ['/partners', '/'],
  faqs: ['/faq', '/courses', '/internships'],
};

const ACTIVE_FLAG_COL: Record<CollectionKey, 'is_active' | 'is_published'> = {
  services: 'is_active',
  partners: 'is_active',
  live_classes: 'is_published',
  learning_resources: 'is_published',
  careers: 'is_published',
  certifications: 'is_published',
  institutional_programs: 'is_published',
  testimonials: 'is_published',
  faqs: 'is_published',
};

function sanitizeRecord(collection: CollectionKey, body: Record<string, unknown>, adminId: string, isCreate: boolean) {
  const status = normalizeStatus(body.status, true);
  const flagCol = ACTIVE_FLAG_COL[collection];
  const isPublic = status === 'published';

  const baseAudit: Record<string, unknown> = {
    status,
    [flagCol]: isPublic,
    display_order: optNum(body.display_order) ?? 0,
    updated_at: new Date().toISOString(),
    updated_by: adminId,
  };
  if (isCreate) {
    baseAudit.created_by = adminId;
  }

  switch (collection) {
    case 'services': {
      const title = optStr(body.title) || '';
      return {
        ...baseAudit,
        title,
        slug: optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`,
        category: optStr(body.category),
        summary: optStr(body.summary),
        detailed_scope: optStr(body.detailed_scope),
        image_url: optStr(body.image_url),
        features: optArr(body.features),
        deliverables: optArr(body.deliverables),
        technologies: optArr(body.technologies),
        specifications: Array.isArray(body.specifications) ? body.specifications : [],
        cta_text: optStr(body.cta_text),
        cta_url: optStr(body.cta_url),
      };
    }
    case 'live_classes': {
      const title = optStr(body.title) || '';
      return {
        ...baseAudit,
        title,
        slug: optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`,
        subject: optStr(body.subject),
        description: optStr(body.description),
        schedule: optStr(body.schedule),
        duration: optStr(body.duration),
        instructor: optStr(body.instructor),
        meeting_url: optStr(body.meeting_url),
        recorded_url: optStr(body.recorded_url),
        resource_links: Array.isArray(body.resource_links) ? body.resource_links : [],
      };
    }
    case 'learning_resources': {
      const title = optStr(body.title) || '';
      return {
        ...baseAudit,
        title,
        slug: optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`,
        category: optStr(body.category),
        description: optStr(body.description),
        file_url: optStr(body.file_url),
        external_url: optStr(body.external_url),
      };
    }
    case 'careers': {
      const title = optStr(body.title) || '';
      return {
        ...baseAudit,
        title,
        slug: optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`,
        department: optStr(body.department),
        location: optStr(body.location),
        employment_type: optStr(body.employment_type),
        description: optStr(body.description),
        eligibility: optStr(body.eligibility),
        requirements: optArr(body.requirements),
        applications_enabled: body.applications_enabled ?? true,
      };
    }
    case 'certifications': {
      const title = optStr(body.title) || '';
      return {
        ...baseAudit,
        title,
        slug: optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`,
        recognition_details: optStr(body.recognition_details),
        description: optStr(body.description),
        image_url: optStr(body.image_url),
        verification_info: optStr(body.verification_info),
      };
    }
    case 'institutional_programs': {
      const title = optStr(body.title) || '';
      const aud = body.audience === 'college' || body.audience === 'both' ? body.audience : 'school';
      return {
        ...baseAudit,
        audience: aud,
        title,
        slug: optStr(body.slug) || `${toSlug(title)}-${Date.now().toString(36)}`,
        program_type: optStr(body.program_type),
        description: optStr(body.description),
        highlights: optArr(body.highlights),
        image_url: optStr(body.image_url),
        cta_text: optStr(body.cta_text),
        cta_url: optStr(body.cta_url),
      };
    }
    case 'testimonials':
      return {
        ...baseAudit,
        author_name: optStr(body.author_name) || '',
        author_title: optStr(body.author_title),
        organization: optStr(body.organization),
        quote: optStr(body.quote) || '',
        rating: optNum(body.rating),
        avatar_url: optStr(body.avatar_url),
        is_featured: body.is_featured ?? isPublic,
      };
    case 'partners':
      return {
        ...baseAudit,
        name: optStr(body.name) || '',
        partner_type: optStr(body.partner_type),
        description: optStr(body.description),
        logo_url: optStr(body.logo_url),
        website: optStr(body.website),
      };
    case 'faqs':
      return {
        ...baseAudit,
        question: optStr(body.question) || '',
        answer: optStr(body.answer) || '',
        category: optStr(body.category),
      };
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ collection: string }> }
) {
  const auth = await verifyAdminSession();
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { collection } = await params;
  if (!(collection in REVALIDATE_MAP)) {
    return NextResponse.json({ success: false, message: 'Unknown collection' }, { status: 404 });
  }

  const client = await getAdminDbClient();
  const { data, error } = await client
    .from(collection as any)
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  return NextResponse.json({ success: true, items: data || [] });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ collection: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'content_editor']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  const { collection } = await params;
  if (!(collection in REVALIDATE_MAP)) {
    return NextResponse.json({ success: false, message: 'Unknown collection' }, { status: 404 });
  }

  const colKey = collection as CollectionKey;
  const body = await req.json();
  const status = normalizeStatus(body.status, false);

  const entityAlias =
    colKey === 'services'
      ? 'service'
      : colKey === 'live_classes'
        ? 'live_class'
        : colKey === 'learning_resources'
          ? 'learning_resource'
          : colKey === 'careers'
            ? 'career'
            : colKey === 'certifications'
              ? 'certification'
              : colKey === 'institutional_programs'
                ? 'institutional_program'
                : colKey === 'testimonials'
                  ? 'testimonial'
                  : colKey === 'partners'
                    ? 'partner'
                    : 'faq';

  const valError = validatePublishRequirements(entityAlias, status, body);
  if (valError) {
    return NextResponse.json({ success: false, message: valError }, { status: 400 });
  }

  const record = sanitizeRecord(colKey, body, auth.adminUser.id, true);
  const client = await getAdminDbClient();
  const { data, error } = await client.from(colKey as any).insert(record as any).select().single();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  await logAdminActivity({
    adminId: auth.adminUser.id,
    adminEmail: auth.adminUser.email,
    action: 'create',
    entityType: colKey,
    entityId: (data as { id?: string })?.id || null,
  });

  REVALIDATE_MAP[colKey].forEach((p) => {
    try {
      revalidatePath(p);
    } catch {}
  });

  return NextResponse.json({ success: true, item: data });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ collection: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'content_editor']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  const { collection } = await params;
  if (!(collection in REVALIDATE_MAP)) {
    return NextResponse.json({ success: false, message: 'Unknown collection' }, { status: 404 });
  }

  const colKey = collection as CollectionKey;
  const body = await req.json();
  if (!body.id) {
    return NextResponse.json({ success: false, message: 'Record ID is required.' }, { status: 400 });
  }

  const status = normalizeStatus(body.status, true);
  const entityAlias =
    colKey === 'services'
      ? 'service'
      : colKey === 'live_classes'
        ? 'live_class'
        : colKey === 'learning_resources'
          ? 'learning_resource'
          : colKey === 'careers'
            ? 'career'
            : colKey === 'certifications'
              ? 'certification'
              : colKey === 'institutional_programs'
                ? 'institutional_program'
                : colKey === 'testimonials'
                  ? 'testimonial'
                  : colKey === 'partners'
                    ? 'partner'
                    : 'faq';

  const valError = validatePublishRequirements(entityAlias, status, body);
  if (valError) {
    return NextResponse.json({ success: false, message: valError }, { status: 400 });
  }

  const record = sanitizeRecord(colKey, body, auth.adminUser.id, false);
  const client = await getAdminDbClient();
  const { data, error } = await client
    .from(colKey as any)
    .update(record as any)
    .eq('id', body.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  await logAdminActivity({
    adminId: auth.adminUser.id,
    adminEmail: auth.adminUser.email,
    action: 'update',
    entityType: colKey,
    entityId: body.id,
  });

  REVALIDATE_MAP[colKey].forEach((p) => {
    try {
      revalidatePath(p);
    } catch {}
  });

  return NextResponse.json({ success: true, item: data });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ collection: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  const { collection } = await params;
  if (!(collection in REVALIDATE_MAP)) {
    return NextResponse.json({ success: false, message: 'Unknown collection' }, { status: 404 });
  }

  const colKey = collection as CollectionKey;
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ success: false, message: 'Record ID is required.' }, { status: 400 });
  }

  const client = await getAdminDbClient();
  const { error } = await client.from(colKey as any).delete().eq('id', id);
  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  await logAdminActivity({
    adminId: auth.adminUser.id,
    adminEmail: auth.adminUser.email,
    action: 'delete',
    entityType: colKey,
    entityId: id,
  });

  REVALIDATE_MAP[colKey].forEach((p) => {
    try {
      revalidatePath(p);
    } catch {}
  });

  return NextResponse.json({ success: true });
}
