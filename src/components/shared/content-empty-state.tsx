import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ContentEmptyState({
  eyebrow,
  title,
  description,
  ctaLabel = 'Contact HydroSync Team',
  ctaHref = '/contact',
}: {
  eyebrow?: string;
  title: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <div className="rounded-2xl border border-theme-border bg-theme-surface p-8 sm:p-12 text-center max-w-2xl mx-auto">
      {eyebrow && (
        <span className="inline-block ds-meta font-semibold text-theme-link mb-2">
          {eyebrow}
        </span>
      )}
      <h2 className="ds-h3">{title}</h2>
      <p className="mt-3 ds-body text-theme-muted">{description}</p>
      {ctaLabel && ctaHref && (
        <div className="mt-6">
          <Link href={ctaHref}>
            <Button variant="secondary" className="gap-2">
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
