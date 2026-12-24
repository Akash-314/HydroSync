import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'iot' | 'embedded' | 'ai' | 'success' | 'warning' | 'error' | 'neutral' | 'highlight';
}

export function Badge({
  className,
  variant = 'default',
  children,
  ...props
}: BadgeProps) {
  const variants = {
    default: 'bg-theme-primary/10 text-theme-link border-theme-link/25 dark:bg-brand-midnight-french/40 dark:text-brand-midnight-link dark:border-brand-midnight-azure/40',
    iot: 'bg-theme-primary/10 text-theme-primary border-theme-primary/20 dark:bg-brand-midnight-azure/25 dark:text-brand-dark-heading dark:border-brand-midnight-azure/40',
    embedded: 'bg-theme-primary/10 text-theme-primary border-theme-primary/20 dark:bg-brand-midnight-french/35 dark:text-brand-dark-heading dark:border-brand-midnight-french/50',
    ai: 'bg-theme-accent/15 text-theme-primary border-theme-accent/30 dark:bg-brand-midnight-imperial/50 dark:text-brand-dark-heading dark:border-brand-midnight-azure/40',
    highlight: 'bg-brand-midnight-yellow/20 text-[#101820] border-brand-midnight-yellow/50 dark:bg-brand-midnight-yellow/20 dark:text-brand-midnight-yellow dark:border-brand-midnight-yellow/40',
    success: 'bg-theme-success/10 text-theme-success border-theme-success/25',
    warning: 'bg-theme-warning/10 text-theme-warning border-theme-warning/25',
    error: 'bg-theme-error/10 text-theme-error border-theme-error/25',
    neutral: 'bg-theme-bg text-theme-muted border-theme-border',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-xs font-medium leading-tight border select-none transition-colors duration-150',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
