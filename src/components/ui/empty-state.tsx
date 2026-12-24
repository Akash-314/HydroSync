import * as React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  actionLabel,
  actionHref,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-start justify-center p-6 sm:p-8 text-left rounded-xl border border-theme-border bg-theme-surface max-w-2xl',
        className
      )}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-theme-bg border border-theme-border text-theme-link mb-4">
        {icon || <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="ds-card-title">{title}</h3>
      <p className="mt-2 ds-support max-w-lg">{description}</p>
      {actionLabel && (actionHref || onAction) && (
        <div className="mt-6">
          {actionHref ? (
            <Button href={actionHref} size="sm" variant="secondary">
              {actionLabel}
            </Button>
          ) : (
            <Button onClick={onAction} size="sm" variant="secondary">
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
