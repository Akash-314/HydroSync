import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminSession, getAdminDbClient, logAdminActivity } from '@/lib/supabase/auth-guard';
import { optStr, optNum, optDate } from '@/lib/cms/validators';
import {
  syncCourseBatchToTrainingBatch,
  deleteSyncedTrainingBatch,
} from '@/lib/supabase/services/training-sync';
import type { CourseBatchRow } from '@/lib/supabase/types';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminSession();
  if (!auth.authenticated) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') === 'internship' ? 'internship' : 'course';
  const parentId = searchParams.get('parentId');

  const client = await getAdminDbClient();
  const table = type === 'internship' ? 'internship_batches' : 'course_batches';
  const fkCol = type === 'internship' ? 'program_id' : 'course_id';

  let query = client.from(table as any).select('*').order('start_date', { ascending: true });
  if (parentId) {
    query = query.eq(fkCol, parentId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 400 });
  }

  let batches = (data || []) as Record<string, any>[];

  // Enrich course_batches with instructor_id/status/training_batch_id from training_batches
  if (type === 'course' && batches.length > 0) {
    const courseIds = Array.from(new Set(batches.map((b) => b.course_id).filter(Boolean))) as string[];
    if (courseIds.length > 0) {
      const { data: tPrograms } = await client
        .from('training_programs')
        .select('id, legacy_course_id')
        .in('legacy_course_id', courseIds);

      const tpIds = (tPrograms || []).map((tp) => tp.id);
      if (tpIds.length > 0) {
        const { data: tBatches } = await client
          .from('training_batches')
          .select('id, program_id, instructor_id, batch_name, status, legacy_course_batch_id')
          .in('program_id', tpIds);

        const tpByCourse = new Map((tPrograms || []).map((tp) => [tp.legacy_course_id, tp.id]));
        const tbById = new Map((tBatches || []).map((tb) => [tb.id, tb]));
        const tbByLegacy = new Map(
          (tBatches || [])
            .filter((tb) => tb.legacy_course_batch_id)
            .map((tb) => [tb.legacy_course_batch_id as string, tb])
        );

        batches = batches.map((b) => {
          const tpId = tpByCourse.get(b.course_id);
          const matchedTb =
            (b.training_batch_id ? tbById.get(b.training_batch_id) : undefined) ||
            tbByLegacy.get(b.id) ||
            (tBatches || []).find(
              (tb) => tb.program_id === tpId && tb.batch_name && tb.batch_name === b.batch_name
            );
          if (!matchedTb) return b;
          return {
            ...b,
            instructor_id: b.instructor_id ?? matchedTb.instructor_id ?? null,
            status: b.status ?? matchedTb.status ?? 'upcoming',
            training_batch_id: b.training_batch_id ?? matchedTb.id,
          };
        });
      }
    }
  }

  return NextResponse.json({ success: true, batches });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'course_manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const type = body.type === 'internship' ? 'internship' : 'course';
    const table = type === 'internship' ? 'internship_batches' : 'course_batches';
    const fkCol = type === 'internship' ? 'program_id' : 'course_id';

    if (!body.parent_id) {
      return NextResponse.json({ success: false, message: 'Parent program ID is required.' }, { status: 400 });
    }

    const client = await getAdminDbClient();
    const baseRecord: Record<string, unknown> = {
      [fkCol]: body.parent_id,
      batch_name: optStr(body.batch_name),
      batch_code: optStr(body.batch_code),
      start_date: optDate(body.start_date),
      end_date: optDate(body.end_date),
      schedule: optStr(body.schedule),
      capacity: optNum(body.capacity),
      updated_at: new Date().toISOString(),
    };

    const instructorId = optStr(body.instructor_id);

    if (type === 'course') {
      baseRecord.learning_mode = optStr(body.learning_mode);
      baseRecord.enrollment_close_date = optDate(body.enrollment_deadline || body.enrollment_close_date);
      baseRecord.is_open = body.is_open ?? true;
    } else {
      baseRecord.mode = optStr(body.mode || body.learning_mode);
      baseRecord.application_deadline = optDate(body.enrollment_deadline || body.application_deadline);
      baseRecord.is_active = body.is_active ?? true;
      if (body.cycle_id !== undefined) baseRecord.cycle_id = optStr(body.cycle_id);
      if (instructorId) baseRecord.instructor_id = instructorId;
    }

    // Include extended instructor/status columns optimistically, fallback if not migrated yet
    const extendedRecord: Record<string, unknown> =
      type === 'course'
        ? {
            ...baseRecord,
            ...(instructorId ? { instructor_id: instructorId } : {}),
            ...(body.status ? { status: optStr(body.status) } : {}),
          }
        : baseRecord;

    let result = await client.from(table as any).insert(extendedRecord).select().single();
    if (result.error && type === 'course' && (instructorId || body.status)) {
      result = await client.from(table as any).insert(baseRecord).select().single();
    }

    if (result.error) {
      return NextResponse.json({ success: false, message: result.error.message }, { status: 400 });
    }

    let createdBatch = result.data as unknown as CourseBatchRow;
    if (type === 'course') {
      const syncedTb = await syncCourseBatchToTrainingBatch(
        client,
        {
          ...createdBatch,
          instructor_id: instructorId ?? createdBatch.instructor_id ?? null,
          status: (optStr(body.status) as CourseBatchRow['status']) || createdBatch.status || 'upcoming',
        },
        auth.adminUser.id
      );
      if (syncedTb) {
        createdBatch = {
          ...createdBatch,
          instructor_id: syncedTb.instructor_id,
          status: syncedTb.status,
          training_batch_id: syncedTb.id,
        };
      }
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'create_batch',
      entityType: table,
      entityId: createdBatch?.id || null,
    });

    revalidatePath('/courses');
    revalidatePath('/internships');
    return NextResponse.json({ success: true, batch: createdBatch });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'course_manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const id = optStr(body.id);
    if (!id) {
      return NextResponse.json({ success: false, message: 'Batch ID is required.' }, { status: 400 });
    }

    const type = body.type === 'internship' ? 'internship' : 'course';
    const table = type === 'internship' ? 'internship_batches' : 'course_batches';
    const client = await getAdminDbClient();

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.batch_name !== undefined) updates.batch_name = optStr(body.batch_name);
    if (body.batch_code !== undefined) updates.batch_code = optStr(body.batch_code);
    if (body.start_date !== undefined) updates.start_date = optDate(body.start_date);
    if (body.end_date !== undefined) updates.end_date = optDate(body.end_date);
    if (body.schedule !== undefined) updates.schedule = optStr(body.schedule);
    if (body.capacity !== undefined) updates.capacity = optNum(body.capacity);

    const instructorId = body.instructor_id !== undefined ? optStr(body.instructor_id) : undefined;
    const statusVal = body.status !== undefined ? optStr(body.status) : undefined;

    if (type === 'course') {
      if (body.learning_mode !== undefined) updates.learning_mode = optStr(body.learning_mode);
      if (body.enrollment_close_date !== undefined || body.enrollment_deadline !== undefined) {
        updates.enrollment_close_date = optDate(body.enrollment_close_date ?? body.enrollment_deadline);
      }
      if (body.is_open !== undefined) updates.is_open = Boolean(body.is_open);
    } else {
      if (body.mode !== undefined || body.learning_mode !== undefined) {
        updates.mode = optStr(body.mode ?? body.learning_mode);
      }
      if (body.application_deadline !== undefined || body.enrollment_deadline !== undefined) {
        updates.application_deadline = optDate(body.application_deadline ?? body.enrollment_deadline);
      }
      if (body.is_active !== undefined) updates.is_active = Boolean(body.is_active);
      if (body.cycle_id !== undefined) updates.cycle_id = optStr(body.cycle_id);
      if (instructorId !== undefined) updates.instructor_id = instructorId;
    }

    const extendedUpdates: Record<string, unknown> = {
      ...updates,
      ...(type === 'course' && instructorId !== undefined ? { instructor_id: instructorId } : {}),
      ...(type === 'course' && statusVal !== undefined ? { status: statusVal } : {}),
    };

    let result = await client.from(table as any).update(extendedUpdates).eq('id', id).select().single();
    if (result.error && type === 'course' && (instructorId !== undefined || statusVal !== undefined)) {
      result = await client.from(table as any).update(updates).eq('id', id).select().single();
    }

    if (result.error) {
      return NextResponse.json({ success: false, message: result.error.message }, { status: 400 });
    }

    let updatedBatch = result.data as unknown as CourseBatchRow;
    if (type === 'course') {
      const syncedTb = await syncCourseBatchToTrainingBatch(
        client,
        {
          ...updatedBatch,
          instructor_id: instructorId !== undefined ? instructorId : (updatedBatch.instructor_id ?? null),
          status: (statusVal as CourseBatchRow['status']) || updatedBatch.status || 'upcoming',
        },
        auth.adminUser.id
      );
      if (syncedTb) {
        updatedBatch = {
          ...updatedBatch,
          instructor_id: syncedTb.instructor_id,
          status: syncedTb.status,
          training_batch_id: syncedTb.id,
        };
      }
    }

    await logAdminActivity({
      adminId: auth.adminUser.id,
      adminEmail: auth.adminUser.email,
      action: 'update_batch',
      entityType: table,
      entityId: id,
    });

    revalidatePath('/courses');
    revalidatePath('/internships');
    return NextResponse.json({ success: true, batch: updatedBatch });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminSession(['owner', 'super_admin', 'manager', 'course_manager', 'internship_manager']);
  if (!auth.authenticated || !auth.adminUser) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const type = searchParams.get('type') === 'internship' ? 'internship' : 'course';
    const table = type === 'internship' ? 'internship_batches' : 'course_batches';

    if (!id) {
      return NextResponse.json({ success: false, message: 'Batch ID required.' }, { status: 400 });
    }

    const client = await getAdminDbClient();
    if (type === 'course') {
      await deleteSyncedTrainingBatch(client, id);
    }

    const { error } = await client.from(table as any).delete().eq('id', id);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    revalidatePath('/courses');
    revalidatePath('/internships');
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
