import * as React from 'react';
import { redirect } from 'next/navigation';
import { verifyPublicUserSession } from '@/lib/supabase/auth-guard';
import { AccountPanel } from '@/components/auth/account-panel';

export const dynamic = 'force-dynamic';

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string }>;
}) {
  const session = await verifyPublicUserSession();

  if (!session.authenticated || !session.user) {
    redirect('/login');
  }

  const resolvedParams = await searchParams;

  return (
    <AccountPanel
      user={session.user}
      canAccessManagement={session.canAccessManagement}
      isInstructor={session.isInstructor}
      justVerified={resolvedParams?.verified === '1'}
    />
  );
}
