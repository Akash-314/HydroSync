import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { toSlug, optStr, optNum, optDate } from '@/lib/cms/validators';
import type { InternshipCycleRow } from '@/lib/supabase/types';

const VALID_SEASONS: InternshipCycleRow['season'][] = ['summer', 'winter', 'spring', 'autumn', 'special'];
const VALID_STATUSES: InternshipCycleRow['status'][] = ['draft', 'open', 'ongoing', 'completed', 'archived'];

export async function GET() {
  const auth = await verifyAdminSession();
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const client = await getAdminDbClient();
  const [{ data: cycles, error }, { data: programs }] = await Promise.all([
    client
      .from('internship_cycles')
      .select('*')
      .order('cycle_year', { ascending: false })
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false }),
    client.from('internship_programs').select('id, title, cycle_id, status'),
  ]);

  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    cycles: cycles || [],
    programs: programs || [],
  });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const client = await getAdminDbClient();

  try {
    const body = await req.json();
    const name = optStr(body?.name);
    const season = (optStr(body?.season)?.toLowerCase() || 'summer') as InternshipCycleRow['season'];
    const cycleYear = Number(body?.cycle_year);
    const status = (optStr(body?.status)?.toLowerCase() || 'draft') as InternshipCycleRow['status'];

    if (!name || name.length < 2) {
      return NextResponse.json({ success: false, message: 'Cycle name must be at least 2 characters.' }, { status: 400 });
    }
    if (!VALID_SEASONS.includes(season)) {
      return NextResponse.json({ success: false, message: 'Invalid cycle season.' }, { status: 400 });
    }
    if (!Number.isInteger(cycleYear) || cycleYear < 2024 || cycleYear > 2100) {
      return NextResponse.json({ success: false, message: 'Cycle year must be between 2024 and 2100.' }, { status: 400 });
    }
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ success: false, message: 'Invalid cycle status.' }, { status: 400 });
    }

    const appOpen = optDate(body?.application_open_date);
    const appClose = optDate(body?.application_close_date);
    const startDate = optDate(body?.start_date);
    const endDate = optDate(body?.end_date);

    if (appOpen && appClose && appClose < appOpen) {
      return NextResponse.json(
        { success: false, message: 'Application closing date cannot be earlier than opening date.' },
        { status: 400 }
      );
    }
    if (startDate && endDate && endDate < startDate) {
      return NextResponse.json(
        { success: false, message: 'Cycle end date cannot be earlier than start date.' },
        { status: 400 }
      );
    }

    const slug = (optStr(body?.slug) || `${season}-${cycleYear}-${toSlug(name)}`).toLowerCase();
    const isPublished = status !== 'draft' && status !== 'archived';

    const { data, error } = await client
      .from('internship_cycles')
      .insert({
        name,
        slug,
        season,
        cycle_year: cycleYear,
        description: optStr(body?.description),
        application_open_date: appOpen,
        application_close_date: appClose,
        start_date: startDate,
        end_date: endDate,
        status,
        is_published: isPublished,
        display_order: optNum(body?.display_order) ?? 0,
        created_by: auth.adminUser.id,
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
      entityType: 'internship_cycle',
      entityId: data.id,
      details: { name, season, cycle_year: cycleYear, status },
    });

    revalidatePath('/internships');
    revalidatePath('/apply');
    return NextResponse.json({ success: true, cycle: data });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
