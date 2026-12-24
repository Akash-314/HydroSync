import * as React from 'react';
import { EventEditor } from '@/components/admin/event-editor';
import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';

export const dynamic = 'force-dynamic';

export default async function NewEventPage() {
  await requireAdminOrRedirect('/admin/events/new');
  return <EventEditor isNew={true} />;
}

