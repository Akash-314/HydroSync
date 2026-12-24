import React from 'react';
import { redirect } from 'next/navigation';
import { PortalShell } from '@/components/portal/portal-shell';
import { getLearnerPortalData } from '@/lib/supabase/services/learner-portal';

export const dynamic = 'force-dynamic';

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const snapshot = await getLearnerPortalData();
  if (!snapshot.authenticated || !snapshot.user) {
    redirect('/login?redirect=/portal');
  }

  return (
    <PortalShell
      userName={snapshot.user.fullName}
      userEmail={snapshot.user.email}
      initialUnreadCount={snapshot.unreadNotifications}
    >
      {children}
    </PortalShell>
  );
}
