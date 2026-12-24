import * as React from 'react';
import { cn } from '@/lib/utils';
import { Container } from '@/components/ui/container';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { BreadcrumbItem } from '@/types';

export interface PageHeroProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  className?: string;
}

export function PageHero({
  title,
  subtitle,
  eyebrow,
  breadcrumbs,
  actions,
  className,
}: PageHeroProps) {
  return (
    <div
      className={cn(
        'border-b border-theme-border bg-theme-surface dark:bg-theme-bg-alt py-12 sm:py-16 lg:py-20 transition-colors',
        className
      )}
    >
      <Container>
        {breadcrumbs && breadcrumbs.length > 0 && (
          <div className="mb-6">
            <Breadcrumbs items={breadcrumbs} />
          </div>
        )}
        <div className="max-w-3xl">
          {eyebrow && (
            <span className="inline-block ds-meta font-semibold text-theme-link dark:text-brand-midnight-yellow mb-3">
              {eyebrow}
            </span>
          )}
          <h1 className="ds-h1">{title}</h1>
          {subtitle && (
            <p className="mt-4 ds-body text-theme-muted max-w-2xl">{subtitle}</p>
          )}
          {actions && <div className="mt-7 flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
      </Container>
    </div>
  );
}
