/**
 * HydroSync Innovations LLP — Dynamic Catalog Database Service
 *
 * Type-safe server-side queries for every content collection, filtered cleanly
 * to return ONLY published/approved records. Unconfigured or empty collections
 * return `data: []` cleanly with zero fabricated fallback data.
 */

import { getActiveServerClient } from '../server';
import { isSupabaseConfigured } from '../client';
import { sanitizeTeamVisibility } from '@/lib/cms/validators';
import type {
  DatabaseResponse,
  CourseRow,
  CourseBatchRow,
  InternshipProgramRow,
  InternshipBatchRow,
  InternshipFormFieldRow,
  ServiceRow,
  ServiceDocumentRow,
  EventRow,
  ProjectRow,
  TeamMemberRow,
  FaqRow,
  TestimonialRow,
  PartnerRow,
  BlogPostRow,
  GalleryItemRow,
  LiveClassRow,
  LearningResourceRow,
  CareerRow,
  CertificationRow,
  InstitutionalProgramRow,
  InternshipCycleRow,
  PageContentRow,
  LiveSessionCategory,
  LiveSessionKind,
} from '../types';

function isPublishedStatus(row: { status?: string | null }): boolean {
  return !row.status || row.status === 'published';
}

function unconfiguredResponse<T>(): DatabaseResponse<T> {
  return { success: false, data: null, error: 'Supabase unconfigured', isConfigured: false };
}

// ---------------------------------------------------------------------------
// 1. COURSES & BATCHES
// ---------------------------------------------------------------------------
export async function getPublishedCourses(): Promise<DatabaseResponse<CourseRow[]>> {
  if (!isSupabaseConfigured()) return unconfiguredResponse();
  const client = getActiveServerClient();
  if (!client) return unconfiguredResponse();

  try {
    const { data, error } = await client
      .from('courses')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) return { success: false, data: null, error: error.message, isConfigured: true };
    const filtered = ((data || []) as CourseRow[]).filter(isPublishedStatus);
    return { success: true, data: filtered, error: null, isConfigured: true };
  } catch (err: unknown) {
    return { success: false, data: null, error: err instanceof Error ? err.message : 'Error', isConfigured: true };
  }
}

export async function getCourseBySlug(slug: string): Promise<CourseRow | null> {
  const client = getActiveServerClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('courses')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();

    if (error || !data) return null;
    const row = data as CourseRow;
    return isPublishedStatus(row) ? row : null;
  } catch {
    return null;
  }
}

export async function getCourseBatches(courseId?: string): Promise<CourseBatchRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    let query = client.from('course_batches').select('*').eq('is_open', true).order('start_date', { ascending: true });
    if (courseId) query = query.eq('course_id', courseId);
    const { data } = await query;
    return (data || []) as CourseBatchRow[];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// 2. INTERNSHIP PROGRAMS, BATCHES & FORM FIELDS
// ---------------------------------------------------------------------------
export async function getActiveInternshipPrograms(): Promise<DatabaseResponse<InternshipProgramRow[]>> {
  if (!isSupabaseConfigured()) return unconfiguredResponse();
  const client = getActiveServerClient();
  if (!client) return unconfiguredResponse();

  try {
    const [{ data, error }, { data: cyclesData }] = await Promise.all([
      client
        .from('internship_programs')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false }),
      client
        .from('internship_cycles')
        .select('id, is_published, status'),
    ]);

    if (error) return { success: false, data: null, error: error.message, isConfigured: true };

    const cycleMap = new Map<string, { is_published: boolean; status: string }>();
    for (const c of (cyclesData || []) as { id: string; is_published: boolean; status: string }[]) {
      cycleMap.set(c.id, c);
    }

    const filtered = ((data || []) as InternshipProgramRow[]).filter((p) => {
      if (!isPublishedStatus(p)) return false;
      if (p.cycle_id) {
        const cyc = cycleMap.get(p.cycle_id);
        // Hide programs linked to unpublished, draft, or archived cycles
        if (!cyc || !cyc.is_published || cyc.status === 'draft' || cyc.status === 'archived') {
          return false;
        }
      }
      return true;
    });
    return { success: true, data: filtered, error: null, isConfigured: true };
  } catch (err: unknown) {
    return { success: false, data: null, error: err instanceof Error ? err.message : 'Error', isConfigured: true };
  }
}

export async function getPublishedInternshipCycles(): Promise<InternshipCycleRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from('internship_cycles')
      .select('*')
      .eq('is_published', true)
      .not('status', 'in', '("draft","archived")')
      .order('cycle_year', { ascending: false })
      .order('display_order', { ascending: true });
    return (data || []) as InternshipCycleRow[];
  } catch {
    return [];
  }
}

export async function getInternshipBatches(programId?: string): Promise<InternshipBatchRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    let query = client.from('internship_batches').select('*').eq('is_active', true).order('start_date', { ascending: true });
    if (programId) query = query.eq('program_id', programId);
    const { data } = await query;
    return (data || []) as InternshipBatchRow[];
  } catch {
    return [];
  }
}

export async function getInternshipFormFields(): Promise<InternshipFormFieldRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from('internship_form_fields')
      .select('*')
      .eq('is_enabled', true)
      .order('display_order', { ascending: true });
    return (data || []) as InternshipFormFieldRow[];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// 3. SERVICES
// ---------------------------------------------------------------------------
export type PublicServiceRow = ServiceRow & { documents: ServiceDocumentRow[] };

export async function getPublishedServices(): Promise<DatabaseResponse<PublicServiceRow[]>> {
  if (!isSupabaseConfigured()) return unconfiguredResponse();
  const client = getActiveServerClient();
  if (!client) return unconfiguredResponse();

  try {
    const [{ data, error }, { data: docs }] = await Promise.all([
      client
        .from('services')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true }),
      client
        .from('service_documents')
        .select('*')
        .eq('is_published', true)
        .order('display_order', { ascending: true }),
    ]);

    if (error) return { success: false, data: null, error: error.message, isConfigured: true };
    const filtered = ((data || []) as ServiceRow[]).filter(isPublishedStatus);

    const docMap = new Map<string, ServiceDocumentRow[]>();
    for (const d of (docs || []) as ServiceDocumentRow[]) {
      if (!d.file_url || !d.file_url.trim()) continue;
      const arr = docMap.get(d.service_id) || [];
      arr.push(d);
      docMap.set(d.service_id, arr);
    }

    const enriched: PublicServiceRow[] = filtered.map((svc) => ({
      ...svc,
      documents: docMap.get(svc.id) || [],
    }));

    return { success: true, data: enriched, error: null, isConfigured: true };
  } catch (err: unknown) {
    return { success: false, data: null, error: err instanceof Error ? err.message : 'Error', isConfigured: true };
  }
}

export const getActiveServices = getPublishedServices;

// ---------------------------------------------------------------------------
// 4. EVENTS
// ---------------------------------------------------------------------------
export async function getOpenEvents(): Promise<DatabaseResponse<EventRow[]>> {
  if (!isSupabaseConfigured()) return unconfiguredResponse();
  const client = getActiveServerClient();
  if (!client) return unconfiguredResponse();

  try {
    const { data, error } = await client
      .from('events')
      .select('*')
      .eq('is_open', true)
      .order('start_date', { ascending: true, nullsFirst: false });

    if (error) return { success: false, data: null, error: error.message, isConfigured: true };
    const filtered = ((data || []) as EventRow[]).filter(isPublishedStatus);
    return { success: true, data: filtered, error: null, isConfigured: true };
  } catch (err: unknown) {
    return { success: false, data: null, error: err instanceof Error ? err.message : 'Error', isConfigured: true };
  }
}

export const getUpcomingEvents = getOpenEvents;

// ---------------------------------------------------------------------------
// 5. PROJECTS
// ---------------------------------------------------------------------------
export async function getPublishedProjects(): Promise<DatabaseResponse<ProjectRow[]>> {
  if (!isSupabaseConfigured()) return unconfiguredResponse();
  const client = getActiveServerClient();
  if (!client) return unconfiguredResponse();

  try {
    const { data, error } = await client
      .from('projects')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true });

    if (error) return { success: false, data: null, error: error.message, isConfigured: true };
    const filtered = ((data || []) as ProjectRow[]).filter(isPublishedStatus);
    return { success: true, data: filtered, error: null, isConfigured: true };
  } catch (err: unknown) {
    return { success: false, data: null, error: err instanceof Error ? err.message : 'Error', isConfigured: true };
  }
}

export async function getProjectBySlug(slug: string): Promise<ProjectRow | null> {
  const client = getActiveServerClient();
  if (!client) return null;
  try {
    const { data } = await client
      .from('projects')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    if (!data) return null;
    const row = data as ProjectRow;
    return isPublishedStatus(row) ? row : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 6. TEAM MEMBERS
// ---------------------------------------------------------------------------
export async function getActiveTeamMembers(): Promise<DatabaseResponse<TeamMemberRow[]>> {
  if (!isSupabaseConfigured()) return unconfiguredResponse();
  const client = getActiveServerClient();
  if (!client) return unconfiguredResponse();

  try {
    // Prefer sanitized team_members_public SQL view; fallback safely to team_members
    let rawRows: TeamMemberRow[] = [];
    const viewRes = await client
      .from('team_members_public')
      .select('*')
      .order('display_order', { ascending: true });

    if (!viewRes.error && viewRes.data) {
      rawRows = viewRes.data as TeamMemberRow[];
    } else {
      const tblRes = await client
        .from('team_members')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });
      if (tblRes.error) {
        return { success: false, data: null, error: tblRes.error.message, isConfigured: true };
      }
      rawRows = (tblRes.data || []) as TeamMemberRow[];
    }

    // Strict defense-in-depth projection: strip any field not explicitly approved for public display
    const sanitized = rawRows.filter(isPublishedStatus).map((m) => {
      const vis = sanitizeTeamVisibility(m.field_visibility);
      return {
        ...m,
        role: vis.show_role ? m.role : null,
        department: vis.show_department ? m.department : null,
        bio: vis.show_bio ? m.bio : null,
        avatar_url: vis.show_avatar ? m.avatar_url : null,
        linkedin_url: vis.show_linkedin ? m.linkedin_url : null,
        skills: vis.show_skills ? m.skills : [],
        social_links: vis.show_social_links ? m.social_links : {},
        email: vis.show_email ? m.email : null,
        phone: vis.show_phone ? m.phone : null,
        address: vis.show_address ? m.address : null,
        joining_date: vis.show_joining_date ? m.joining_date : null,
        field_visibility: vis,
      };
    });

    return { success: true, data: sanitized, error: null, isConfigured: true };
  } catch (err: unknown) {
    return { success: false, data: null, error: err instanceof Error ? err.message : 'Error', isConfigured: true };
  }
}

// ---------------------------------------------------------------------------
// 7. FAQS, TESTIMONIALS, PARTNERS
// ---------------------------------------------------------------------------
export async function getPublishedFaqs(category?: string): Promise<DatabaseResponse<FaqRow[]>> {
  if (!isSupabaseConfigured()) return unconfiguredResponse();
  const client = getActiveServerClient();
  if (!client) return unconfiguredResponse();

  try {
    let query = client
      .from('faqs')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true });

    if (category) query = query.eq('category', category);
    const { data, error } = await query;
    if (error) return { success: false, data: null, error: error.message, isConfigured: true };
    const filtered = ((data || []) as FaqRow[]).filter(isPublishedStatus);
    return { success: true, data: filtered, error: null, isConfigured: true };
  } catch (err: unknown) {
    return { success: false, data: null, error: err instanceof Error ? err.message : 'Error', isConfigured: true };
  }
}

export async function getPublishedTestimonials(featuredOnly = false): Promise<DatabaseResponse<TestimonialRow[]>> {
  if (!isSupabaseConfigured()) return unconfiguredResponse();
  const client = getActiveServerClient();
  if (!client) return unconfiguredResponse();

  try {
    let query = client.from('testimonials').select('*').eq('is_published', true);
    if (featuredOnly) query = query.eq('is_featured', true);
    const { data, error } = await query;
    if (error) return { success: false, data: null, error: error.message, isConfigured: true };
    const filtered = ((data || []) as TestimonialRow[]).filter(isPublishedStatus);
    return { success: true, data: filtered, error: null, isConfigured: true };
  } catch (err: unknown) {
    return { success: false, data: null, error: err instanceof Error ? err.message : 'Error', isConfigured: true };
  }
}

export async function getFeaturedTestimonials(): Promise<DatabaseResponse<TestimonialRow[]>> {
  return getPublishedTestimonials(true);
}

export async function getActivePartners(): Promise<DatabaseResponse<PartnerRow[]>> {
  if (!isSupabaseConfigured()) return unconfiguredResponse();
  const client = getActiveServerClient();
  if (!client) return unconfiguredResponse();

  try {
    const { data, error } = await client
      .from('partners')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    if (error) return { success: false, data: null, error: error.message, isConfigured: true };
    const filtered = ((data || []) as PartnerRow[]).filter(isPublishedStatus);
    return { success: true, data: filtered, error: null, isConfigured: true };
  } catch (err: unknown) {
    return { success: false, data: null, error: err instanceof Error ? err.message : 'Error', isConfigured: true };
  }
}

// ---------------------------------------------------------------------------
// 8. GALLERY & BLOG
// ---------------------------------------------------------------------------
export async function getPublishedGalleryItems(): Promise<GalleryItemRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from('gallery_items')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true });
    return ((data || []) as GalleryItemRow[]).filter(isPublishedStatus);
  } catch {
    return [];
  }
}

export async function getPublishedBlogPosts(): Promise<BlogPostRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from('blog_posts')
      .select('*')
      .eq('is_published', true)
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });
    return ((data || []) as BlogPostRow[]).filter(isPublishedStatus);
  } catch {
    return [];
  }
}

export async function getBlogPostBySlug(slug: string): Promise<BlogPostRow | null> {
  const client = getActiveServerClient();
  if (!client) return null;
  try {
    const { data } = await client
      .from('blog_posts')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    if (!data) return null;
    const row = data as BlogPostRow;
    return isPublishedStatus(row) ? row : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 9. NEW CMS COLLECTIONS (Live Classes, Resources, Careers, Certifications, Institutional)
// ---------------------------------------------------------------------------
export async function getPublishedLiveClasses(): Promise<LiveClassRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from('live_classes')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true });
    return ((data || []) as LiveClassRow[]).filter(isPublishedStatus);
  } catch {
    return [];
  }
}

export async function getPublicLiveSessionSummaries(filter?: {
  sessionCategories?: LiveSessionCategory[];
  sessionKind?: LiveSessionKind;
}) {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    let query = client
      .from('live_sessions_public' as any)
      .select('*')
      .order('starts_at', { ascending: true, nullsFirst: false });

    if (filter?.sessionCategories && filter.sessionCategories.length > 0) {
      query = query.in('session_category', filter.sessionCategories);
    }
    if (filter?.sessionKind) {
      query = query.eq('session_kind', filter.sessionKind);
    }

    const { data: viewRows, error: viewErr } = await query;

    let rows: any[] = !viewErr && viewRows ? (viewRows as any[]) : [];

    // Safe fallback if view isn't present or filtered column misses in legacy DB: select ONLY non-secret columns
    if (viewErr) {
      let fb = client
        .from('live_sessions')
        .select(
          'id, title, slug, session_kind, session_category, description, thumbnail_url, institutional_program_id, training_program_id, course_id, institution_target, starts_at, ends_at, timezone, session_status, status, is_published, created_at'
        )
        .eq('is_published', true)
        .eq('status', 'published')
        .neq('session_kind', 'internship_live')
        .order('starts_at', { ascending: true, nullsFirst: false });

      if (filter?.sessionCategories && filter.sessionCategories.length > 0) {
        fb = fb.in('session_category', filter.sessionCategories);
      }
      if (filter?.sessionKind) {
        fb = fb.eq('session_kind', filter.sessionKind);
      }

      const { data: fbRows } = await fb;
      rows = (fbRows as any[]) || [];
    }

    // Never return meeting_url, meeting_password, or additional_instructions publicly
    return rows.map((r) => ({
      ...r,
      meeting_url: null,
      meeting_password: null,
      additional_instructions: null,
    }));
  } catch {
    return [];
  }
}

export async function getPublishedLearningResources(): Promise<LearningResourceRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from('learning_resources')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true });
    return ((data || []) as LearningResourceRow[]).filter(isPublishedStatus);
  } catch {
    return [];
  }
}

export async function getPublishedCareers(): Promise<CareerRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from('careers')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true });
    return ((data || []) as CareerRow[]).filter(isPublishedStatus);
  } catch {
    return [];
  }
}

export async function getPublishedCertifications(): Promise<CertificationRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from('certifications')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true });
    return ((data || []) as CertificationRow[]).filter(isPublishedStatus);
  } catch {
    return [];
  }
}

export async function getPublishedInstitutionalPrograms(
  audience?: 'school' | 'college'
): Promise<InstitutionalProgramRow[]> {
  const client = getActiveServerClient();
  if (!client) return [];
  try {
    const { data } = await client
      .from('institutional_programs')
      .select('*')
      .eq('is_published', true)
      .order('display_order', { ascending: true });
    const rows = ((data || []) as InstitutionalProgramRow[]).filter(isPublishedStatus);
    if (!audience) return rows;
    return rows.filter((r) => r.audience === audience || r.audience === 'both');
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// 10. PAGE SECTIONS & SITE SETTINGS
// ---------------------------------------------------------------------------
export async function getPageContentMap(pageSlug: string): Promise<Record<string, PageContentRow>> {
  const client = getActiveServerClient();
  if (!client) return {};
  try {
    const { data } = await client
      .from('page_contents')
      .select('*')
      .eq('page_slug', pageSlug)
      .eq('is_published', true)
      .order('display_order', { ascending: true });

    const map: Record<string, PageContentRow> = {};
    for (const row of (data || []) as PageContentRow[]) {
      if (isPublishedStatus(row)) {
        map[row.section_key] = row;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export async function getSiteSettingsMap(): Promise<Record<string, any>> {
  const client = getActiveServerClient();
  if (!client) return {};
  try {
    const { data } = await client.from('site_settings').select('key, value');
    const map: Record<string, any> = {};
    for (const row of (data || []) as { key: string; value: any }[]) {
      map[row.key] = row.value;
    }
    return map;
  } catch {
    return {};
  }
}
