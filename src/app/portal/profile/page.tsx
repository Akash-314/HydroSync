import type { Metadata } from 'next';
import { getLearnerPortalData } from '@/lib/supabase/services/learner-portal';
import { PortalProfileClient } from '@/components/portal/portal-profile-client';

export const metadata: Metadata = {
  title: 'Profile | Learner Portal',
};

export const dynamic = 'force-dynamic';

export default async function PortalProfilePage() {
  const data = await getLearnerPortalData();

  return (
    <PortalProfileClient
      user={{
        email: data.user?.email || '',
        fullName: data.user?.fullName || 'Participant',
        emailConfirmed: Boolean(data.user?.emailConfirmed),
        role: data.user?.role || 'learner',
        isInstructor: Boolean(data.user?.isInstructor),
      }}
    />
  );
}
