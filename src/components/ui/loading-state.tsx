import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LoadingStateProps {
  message?: string;
  className?: string;
}

export function LoadingState({
  message = 'Loading...',
  className,
}: LoadingStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-10 sm:p-12 text-center rounded-2xl border border-theme-border bg-theme-surface',
        className
      )}
    >
      <Loader2 className="h-7 w-7 animate-spin text-theme-link mb-3" />
      <p className="ds-support">{message}</p>
    </div>
  );
}
