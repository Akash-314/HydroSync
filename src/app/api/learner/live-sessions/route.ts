import { NextResponse } from 'next/server';
import { verifyPublicUserSession } from '@/lib/supabase/auth-guard';
import { createAdminServerClient } from '@/lib/supabase/server-auth';

export async function GET() {
  const session = await verifyPublicUserSession();
  if (!session.authenticated || !session.user) {
    return NextResponse.json({ success: false, message: 'Authentication required.' }, { status: 401 });
  }

  const supabase = await createAdminServerClient();
  const userId = session.user.id;

  // Resolve strictly active training, course & institutional memberships (never internship recordings)
  const [{ data: activeEnr }, { data: activeTrainingEnr }] = await Promise.all([
    supabase
      .from('enrollments')
      .select('program_type, course_id, course_batch_id, institutional_program_id')
      .eq('user_id', userId)
      .eq('status', 'active'),
    supabase
      .from('training_enrollments')
      .select('program_id, batch_id')
      .eq('user_id', userId)
      .eq('status', 'active'),
  ]);

  const instIds = new Set(
    (activeEnr || []).map((e) => e.institutional_program_id).filter(Boolean) as string[]
  );
  const courseMemberships = (activeEnr || [])
    .filter((e) => e.program_type === 'course' && e.course_id)
    .map((e) => ({ course_id: e.course_id as string, course_batch_id: e.course_batch_id }));
  const tpMemberships = (activeTrainingEnr || []).map((e) => ({
    program_id: e.program_id,
    batch_id: e.batch_id,
  }));

  if (instIds.size === 0 && courseMemberships.length === 0 && tpMemberships.length === 0) {
    return NextResponse.json({ success: true, sessions: [] });
  }

  const { data: publishedSessions, error } = await supabase
    .from('live_sessions')
    .select('*')
    .eq('status', 'published')
    .eq('is_published', true)
    .neq('session_kind', 'internship_live')
    .order('starts_at', { ascending: true, nullsFirst: false });

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  const authorized = (publishedSessions || []).filter((s) => {
    if (s.institutional_program_id && instIds.has(s.institutional_program_id)) {
      return true;
    }
    if (s.course_id) {
      const match = courseMemberships.some(
        (m) => m.course_id === s.course_id && (!s.course_batch_id || m.course_batch_id === s.course_batch_id)
      );
      if (match) return true;
    }
    if (s.training_program_id) {
      const match = tpMemberships.some(
        (m) => m.program_id === s.training_program_id && (!s.training_batch_id || m.batch_id === s.training_batch_id)
      );
      if (match) return true;
    }
    return false;
  });

  // Enrich with program & instructor names
  const courseIds = Array.from(new Set(authorized.map((s) => s.course_id).filter(Boolean) as string[]));
  const instProgIds = Array.from(
    new Set(authorized.map((s) => s.institutional_program_id).filter(Boolean) as string[])
  );
  const tpIds = Array.from(new Set(authorized.map((s) => s.training_program_id).filter(Boolean) as string[]));
  const instStaffIds = Array.from(new Set(authorized.map((s) => s.instructor_id).filter(Boolean) as string[]));

  const [coursesRes, instProgsRes, tpRes, instructorsRes] = await Promise.all([
    courseIds.length > 0
      ? supabase.from('courses').select('id, title').in('id', courseIds)
      : Promise.resolve({ data: [] }),
    instProgIds.length > 0
      ? supabase.from('institutional_programs').select('id, title').in('id', instProgIds)
      : Promise.resolve({ data: [] }),
    tpIds.length > 0
      ? supabase.from('training_programs').select('id, title').in('id', tpIds)
      : Promise.resolve({ data: [] }),
    instStaffIds.length > 0
      ? supabase.from('instructors').select('id, full_name').in('id', instStaffIds)
      : Promise.resolve({ data: [] }),
  ]);

  const cMap = new Map((coursesRes.data || []).map((c) => [c.id, c.title]));
  const iMap = new Map((instProgsRes.data || []).map((p) => [p.id, p.title]));
  const tMap = new Map((tpRes.data || []).map((t) => [t.id, t.title]));
  const sMap = new Map((instructorsRes.data || []).map((i) => [i.id, i.full_name]));

  const enriched = authorized.map((s) => ({
    ...s,
    program_title:
      (s.institutional_program_id && iMap.get(s.institutional_program_id)) ||
      (s.course_id && cMap.get(s.course_id)) ||
      (s.training_program_id && tMap.get(s.training_program_id)) ||
      null,
    instructor_name: s.instructor_id ? sMap.get(s.instructor_id) || null : null,
  }));

  return NextResponse.json({ success: true, sessions: enriched });
}
