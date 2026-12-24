import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        'mb-12 md:mb-16',
        align === 'center' ? 'text-center mx-auto max-w-2xl' : 'max-w-2xl',
        className
      )}
    >
      {eyebrow && (
        <span className="inline-block ds-meta font-semibold text-brand-secondary dark:text-brand-midnight-link mb-2.5">
          {eyebrow}
        </span>
      )}
      <h2 className="ds-h2">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3.5 ds-prose text-theme-body dark:text-brand-dark-body">
          {subtitle}
        </p>
      )}
    </div>
  );
}
