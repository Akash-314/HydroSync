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
        'flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-theme-border bg-theme-surface max-w-xl mx-auto',
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-theme-bg border border-theme-border text-theme-link mb-4">
        {icon || <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="ds-card-title">{title}</h3>
      <p className="mt-2 ds-support max-w-md">{description}</p>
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
