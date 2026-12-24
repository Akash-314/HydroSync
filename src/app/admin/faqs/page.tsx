import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import { fetchAdminCollection } from '@/lib/supabase/admin-collection';
import { CollectionCmsManager } from '@/components/admin/collection-cms-manager';

export const dynamic = 'force-dynamic';

export default async function AdminFaqsPage() {
  await requireAdminOrRedirect('/admin/faqs');
  const items = await fetchAdminCollection('faqs');
  return <CollectionCmsManager collection="faqs" initialItems={items} />;
}
