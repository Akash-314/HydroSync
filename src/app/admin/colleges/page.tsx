import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import { InstitutionalWorkspace } from '@/components/admin/institutional-workspace';

export const dynamic = 'force-dynamic';

export default async function AdminCollegesPage() {
  await requireAdminOrRedirect('/admin/colleges');
  return <InstitutionalWorkspace initialAudience="college" />;
}
