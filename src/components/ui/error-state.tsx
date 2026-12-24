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
        'flex flex-col items-center justify-center p-8 sm:p-10 text-center rounded-2xl border border-theme-error/30 bg-theme-surface max-w-xl mx-auto',
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-theme-error/10 text-theme-error mb-4">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="ds-card-title">{title}</h3>
      <p className="mt-2 ds-support max-w-md">{message}</p>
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
