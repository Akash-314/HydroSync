import * as React from 'react';
import { TeamEditor } from '@/components/admin/team-editor';
import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';

export const dynamic = 'force-dynamic';

export default async function NewTeamMemberPage() {
  await requireAdminOrRedirect('/admin/team/new');
  return <TeamEditor isNew={true} />;
}

