import { NextRequest, NextResponse } from 'next/server';
import { verifyPublicUserSession } from '@/lib/supabase/auth-guard';
import { createAdminServerClient } from '@/lib/supabase/server-auth';
import { getPrivateBucketSignedUrl } from '@/lib/supabase/storage';
import {
  canAccessInternshipLecture,
  type ActiveInternshipMembership,
} from '@/lib/supabase/services/internship-access';
import type { RecordedLectureRow } from '@/lib/supabase/types';

export async function GET(req: NextRequest) {
  const session = await verifyPublicUserSession();
  if (!session.authenticated || !session.user) {
    return NextResponse.json({ success: false, message: 'Authentication required.' }, { status: 401 });
  }

  const supabase = await createAdminServerClient();
  const userId = session.user.id;
  const { searchParams } = new URL(req.url);
  const resourceFor = searchParams.get('resourceFor');

  // 1. Resolve strictly active internship memberships for this authenticated user
  const { data: intEnrollments, error: enrErr } = await supabase
    .from('internship_enrollments')
    .select('program_id, batch_id, status')
    .eq('user_id', userId);

  if (enrErr) {
    return NextResponse.json({ success: false, message: enrErr.message }, { status: 400 });
  }

  const activeMemberships: ActiveInternshipMembership[] = (intEnrollments || [])
    .filter((e) => e.status === 'active')
    .map((e) => ({
      program_id: e.program_id,
      batch_id: e.batch_id,
      status: e.status,
    }));

  if (activeMemberships.length === 0) {
    if (resourceFor) {
      return NextResponse.json(
        { success: false, message: 'Active internship enrollment is required to download lecture notes.' },
        { status: 403 }
      );
    }
    return NextResponse.json({ success: true, lectures: [] });
  }

  const programIds = Array.from(new Set(activeMemberships.map((m) => m.program_id)));

  // 2. Fetch published internship recorded lectures scoped strictly to enrolled programs
  const { data: candidateLectures, error: lecErr } = await supabase
    .from('recorded_lectures')
    .select('*')
    .in('internship_program_id', programIds)
    .eq('status', 'published')
    .eq('is_published', true)
    .order('module_number', { ascending: true })
    .order('display_order', { ascending: true });

  if (lecErr) {
    return NextResponse.json({ success: false, message: lecErr.message }, { status: 400 });
  }

  const accessibleLectures = ((candidateLectures || []) as RecordedLectureRow[]).filter((lec) =>
    canAccessInternshipLecture(lec, activeMemberships)
  );

  // 3. If requesting signed download URL for private lecture notes PDF/resource
  if (resourceFor) {
    const matched = accessibleLectures.find((l) => l.id === resourceFor);
    if (!matched || !matched.resource_path) {
      return NextResponse.json(
        { success: false, message: 'Lecture resource not found or access denied.' },
        { status: 403 }
      );
    }

    const { url, error } = await getPrivateBucketSignedUrl(
      'lecture-resources',
      matched.resource_path,
      3600,
      supabase
    );
    if (error || !url) {
      return NextResponse.json({ success: false, message: error || 'Unable to generate download link.' }, { status: 400 });
    }
    return NextResponse.json({ success: true, signedUrl: url });
  }

  // Enrich with program & batch names cleanly
  const batchIds = Array.from(
    new Set(accessibleLectures.map((l) => l.internship_batch_id).filter(Boolean) as string[])
  );
  const [{ data: progs }, { data: batches }] = await Promise.all([
    supabase.from('internship_programs').select('id, title, slug').in('id', programIds),
    batchIds.length > 0
      ? supabase.from('internship_batches').select('id, batch_name').in('id', batchIds)
      : Promise.resolve({ data: [] }),
  ]);

  const progMap = new Map((progs || []).map((p) => [p.id, p.title]));
  const batchMap = new Map((batches || []).map((b) => [b.id, b.batch_name]));

  const lectures = accessibleLectures.map((l) => ({
    ...l,
    program_title: l.internship_program_id ? progMap.get(l.internship_program_id) || null : null,
    batch_name: l.internship_batch_id ? batchMap.get(l.internship_batch_id) || null : null,
  }));

  return NextResponse.json({ success: true, lectures });
}
