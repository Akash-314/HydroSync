import * as React from 'react';
import { ProjectEditor } from '@/components/admin/project-editor';
import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';

export const dynamic = 'force-dynamic';

export default async function NewProjectPage() {
  await requireAdminOrRedirect('/admin/projects/new');
  return <ProjectEditor isNew={true} />;
}

