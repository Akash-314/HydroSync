import { getAdminDbClient } from '@/lib/supabase/auth-guard';

export async function fetchAdminCollection(tableName: string): Promise<Record<string, any>[]> {
  try {
    const client = await getAdminDbClient();
    const { data } = await client
      .from(tableName as any)
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false });
    return (data || []) as Record<string, any>[];
  } catch {
    return [];
  }
}
