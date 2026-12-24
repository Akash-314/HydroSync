import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { toSlug, optStr, optNum, optDate } from '@/lib/cms/validators';
import type { InternshipCycleRow } from '@/lib/supabase/types';

const VALID_SEASONS: InternshipCycleRow['season'][] = ['summer', 'winter', 'spring', 'autumn', 'special'];
const VALID_STATUSES: InternshipCycleRow['status'][] = ['draft', 'open', 'ongoing', 'completed', 'archived'];

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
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
      return NextResponse.json({ success: false, message: 'Invalid cycle year.' }, { status: 400 });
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
        { success: false, message: 'Application closing date cannot precede opening date.' },
        { status: 400 }
      );
    }
    if (startDate && endDate && endDate < startDate) {
      return NextResponse.json(
        { success: false, message: 'Cycle end date cannot precede start date.' },
        { status: 400 }
      );
    }

    const slug = (optStr(body?.slug) || `${season}-${cycleYear}-${toSlug(name)}`).toLowerCase();
    const isPublished = status !== 'draft' && status !== 'archived';

    const { data, error } = await client
      .from('internship_cycles')
      .update({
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
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update',
      entityType: 'internship_cycle',
      entityId: id,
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

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: auth.error || 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const client = await getAdminDbClient();

  const { error } = await client.from('internship_cycles').delete().eq('id', id);
  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  await logAdminActivity({
    adminId: auth.adminUser.id,
    adminEmail: auth.adminUser.email,
    action: 'delete',
    entityType: 'internship_cycle',
    entityId: id,
  });

  revalidatePath('/internships');
  revalidatePath('/apply');
  return NextResponse.json({ success: true });
}
