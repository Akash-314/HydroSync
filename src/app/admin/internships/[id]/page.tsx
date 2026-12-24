import * as React from 'react';
import { notFound } from 'next/navigation';
import { InternshipEditor } from '@/components/admin/internship-editor';
import { getAdminDbClient, requireAdminOrRedirect } from '@/lib/supabase/auth-guard';
import type { InternshipProgramRow } from '@/lib/supabase/types';

export const dynamic = 'force-dynamic';

async function fetchProgramById(id: string): Promise<InternshipProgramRow | null> {
  const client = await getAdminDbClient();

  try {
    const { data } = await client
      .from('internship_programs')
      .select('*')
      .or(`id.eq.${id},slug.eq.${id}`)
      .single();

    return (data as InternshipProgramRow) || null;
  } catch {
    return null;
  }
}

export default async function EditInternshipPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdminOrRedirect(`/admin/internships/${id}`);
  const program = await fetchProgramById(id);

  if (!program) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-brand-secondary">
          Internship Management
        </span>
        <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
          Edit Program: {program.title}
        </h1>
        <p className="text-xs text-theme-muted mt-1">
          Configure program details, optional batches, and application requirements. Empty fields stay hidden publicly.
        </p>
      </div>

      <InternshipEditor initialProgram={program} />
    </div>
  );
}
