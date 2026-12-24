import type { Metadata } from 'next';
import { getLearnerPortalData } from '@/lib/supabase/services/learner-portal';
import { PortalNotificationsClient } from '@/components/portal/portal-notifications-client';

export const metadata: Metadata = {
  title: 'Notifications | Learner Portal',
};

export const dynamic = 'force-dynamic';

export default async function PortalNotificationsPage() {
  const data = await getLearnerPortalData();

  return <PortalNotificationsClient initialItems={data.notifications} />;
}
