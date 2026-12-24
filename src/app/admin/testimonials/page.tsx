import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import { fetchAdminCollection } from '@/lib/supabase/admin-collection';
import { CollectionCmsManager } from '@/components/admin/collection-cms-manager';

export const dynamic = 'force-dynamic';

export default async function AdminTestimonialsPage() {
  await requireAdminOrRedirect('/admin/testimonials');
  const items = await fetchAdminCollection('testimonials');
  return <CollectionCmsManager collection="testimonials" initialItems={items} />;
}
