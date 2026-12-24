import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import { LiveSessionScheduler } from '@/components/admin/live-session-scheduler';

export const dynamic = 'force-dynamic';

export default async function AdminLiveClassesPage() {
  await requireAdminOrRedirect('/admin/live-classes');
  return <LiveSessionScheduler />;
}
