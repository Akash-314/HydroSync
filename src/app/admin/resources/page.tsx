import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import { fetchAdminCollection } from '@/lib/supabase/admin-collection';
import { CollectionCmsManager } from '@/components/admin/collection-cms-manager';

export const dynamic = 'force-dynamic';

export default async function AdminResourcesPage() {
  await requireAdminOrRedirect('/admin/resources');
  const items = await fetchAdminCollection('learning_resources');
  return <CollectionCmsManager collection="learning_resources" initialItems={items} />;
}
