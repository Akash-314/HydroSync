import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import { fetchAdminCollection } from '@/lib/supabase/admin-collection';
import { CollectionCmsManager } from '@/components/admin/collection-cms-manager';

export const dynamic = 'force-dynamic';

export default async function AdminCertificationsPage() {
  await requireAdminOrRedirect('/admin/certifications');
  const items = await fetchAdminCollection('certifications');
  return <CollectionCmsManager collection="certifications" initialItems={items} />;
}
