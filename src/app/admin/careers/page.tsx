import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import { fetchAdminCollection } from '@/lib/supabase/admin-collection';
import { CollectionCmsManager } from '@/components/admin/collection-cms-manager';

export const dynamic = 'force-dynamic';

export default async function AdminCareersPage() {
  await requireAdminOrRedirect('/admin/careers');
  const items = await fetchAdminCollection('careers');
  return <CollectionCmsManager collection="careers" initialItems={items} />;
}
