import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', error, ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          'ds-input',
          error && 'border-theme-error focus:border-theme-error focus:ring-theme-error/20',
          className
        )}
        {...props}
      />
    );
  }
);

Input.displayName = 'Input';
