import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import { InstitutionalWorkspace } from '@/components/admin/institutional-workspace';

export const dynamic = 'force-dynamic';

export default async function AdminInstitutionalPage() {
  await requireAdminOrRedirect('/admin/institutional');
  return <InstitutionalWorkspace initialAudience="all" />;
}
