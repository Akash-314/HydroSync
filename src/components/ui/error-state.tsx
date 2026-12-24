import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'Unable to complete this operation. Please verify your connection and try again.',
  retryLabel = 'Try Again',
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start justify-center p-6 sm:p-8 text-left rounded-xl border border-theme-error/30 bg-theme-surface max-w-2xl',
        className
      )}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-theme-error/10 text-theme-error mb-4">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="ds-card-title">{title}</h3>
      <p className="mt-2 ds-support max-w-lg">{message}</p>
      {onRetry && (
        <div className="mt-6">
          <Button onClick={onRetry} size="sm" variant="secondary">
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
