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
        'border-b border-theme-border bg-theme-surface dark:bg-theme-bg-alt py-14 sm:py-16 lg:py-20 transition-colors duration-150',
        className
      )}
    >
      <Container>
        {breadcrumbs && breadcrumbs.length > 0 && (
          <div className="mb-4 reveal-fade-up">
            <Breadcrumbs items={breadcrumbs} />
          </div>
        )}
        <div className="max-w-3xl reveal-fade-up reveal-delay-1">
          <h1 className="ds-h1">{title}</h1>
          {subtitle && (
            <p className="mt-4 ds-prose text-theme-muted">{subtitle}</p>
          )}
          {eyebrow && !breadcrumbs?.length && (
            <p className="mt-2 ds-meta text-theme-link">{eyebrow}</p>
          )}
          {actions && <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>}
        </div>
      </Container>
    </div>
  );
}
