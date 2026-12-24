import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import { fetchAdminCollection } from '@/lib/supabase/admin-collection';
import { CollectionCmsManager } from '@/components/admin/collection-cms-manager';

export const dynamic = 'force-dynamic';

export default async function AdminPartnersPage() {
  await requireAdminOrRedirect('/admin/partners');
  const items = await fetchAdminCollection('partners');
  return <CollectionCmsManager collection="partners" initialItems={items} />;
}
