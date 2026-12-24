import { requireAdminOrRedirect, getAdminDbClient } from '@/lib/supabase/auth-guard';
import { ServicesManager } from '@/components/admin/services-manager';

export const dynamic = 'force-dynamic';

export default async function AdminServicesPage() {
  await requireAdminOrRedirect('/admin/services');
  const client = await getAdminDbClient();

  const [{ data: services }, { data: docs }] = await Promise.all([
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

  const docMap = new Map<string, typeof docs>();
  for (const d of docs || []) {
    const arr = docMap.get(d.service_id) || [];
    arr.push(d);
    docMap.set(d.service_id, arr);
  }

  const enriched = (services || []).map((svc) => ({
    ...svc,
    documents: docMap.get(svc.id) || [],
  }));

  return <ServicesManager initialServices={enriched} />;
}
