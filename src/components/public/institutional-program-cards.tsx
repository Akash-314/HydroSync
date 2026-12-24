import Link from 'next/link';
import { ArrowRight, CheckCircle2, Cpu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { InstitutionalProgramRow } from '@/lib/supabase/types';

export function InstitutionalProgramCards({
  programs,
}: {
  programs: InstitutionalProgramRow[];
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {programs.map((prog) => {
        const highlights = Array.isArray(prog.highlights) ? prog.highlights.filter(Boolean) : [];
        const technologies = Array.isArray(prog.technologies) ? prog.technologies.filter(Boolean) : [];
        const learningAreas = Array.isArray(prog.learning_areas) ? prog.learning_areas.filter(Boolean) : [];

        return (
          <div
            key={prog.id}
            className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              {prog.image_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={prog.image_url}
                  alt={prog.title}
                  className="w-full rounded-xl border border-theme-border aspect-video object-cover"
                />
              )}

              <div className="flex flex-wrap items-center gap-2">
                {prog.program_type && (
                  <span className="inline-block text-xs font-mono text-theme-link">
                    {prog.program_type}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono uppercase">
                  Continuous Program
                </span>
              </div>

              <h2 className="text-xl font-bold font-heading text-theme-heading">{prog.title}</h2>

              {prog.description && (
                <p className="text-sm text-theme-muted leading-relaxed whitespace-pre-line">
                  {prog.description}
                </p>
              )}

              {prog.workshop_info && (
                <div className="p-3 rounded-xl bg-theme-bg border border-theme-border text-xs text-theme-body">
                  <strong className="text-theme-heading block mb-0.5">Workshops &amp; Training:</strong>
                  <span>{prog.workshop_info}</span>
                </div>
              )}

              {learningAreas.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-mono uppercase text-theme-muted block">
                    Learning Areas
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {learningAreas.map((area, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-theme-bg border border-theme-border text-xs text-theme-heading"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {technologies.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-mono uppercase text-theme-muted inline-flex items-center gap-1">
                    <Cpu className="h-3 w-3 text-theme-link" /> Technologies
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {technologies.map((tech, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-theme-link/10 text-theme-link text-xs font-mono"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {highlights.length > 0 && (
                <ul className="space-y-1.5 pt-2">
                  {highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-theme-body">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {prog.cta_text && prog.cta_url && (
              <Link href={prog.cta_url}>
                <Button variant="outline" size="sm" className="gap-1.5">
                  {prog.cta_text} <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
