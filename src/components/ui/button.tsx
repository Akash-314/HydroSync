import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'link' | 'cta' | 'blue' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  href?: string;
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      href,
      isLoading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center gap-2 font-semibold rounded-md transition-[transform,background-color,border-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-theme-link dark:focus-visible:ring-brand-midnight-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-theme-bg disabled:opacity-50 disabled:pointer-events-none select-none';

    const variants = {
      primary:
        'bg-brand-primary text-white border border-brand-primary hover:bg-brand-secondary hover:border-brand-secondary dark:bg-brand-midnight-french dark:text-white dark:border-brand-midnight-azure/60 dark:hover:bg-brand-midnight-azure shadow-[inset_0_1px_0_rgb(255_255_255_/_0.14),0_1px_2px_0_rgb(16_46_74_/_0.08)]',
      blue:
        'bg-brand-primary text-white border border-brand-primary hover:bg-brand-secondary hover:border-brand-secondary dark:bg-brand-midnight-french dark:text-white dark:border-brand-midnight-azure/60 dark:hover:bg-brand-midnight-azure shadow-[inset_0_1px_0_rgb(255_255_255_/_0.14),0_1px_2px_0_rgb(16_46_74_/_0.08)]',
      cta:
        'bg-brand-primary text-white border border-brand-primary hover:bg-brand-secondary hover:border-brand-secondary dark:bg-brand-midnight-yellow dark:text-[#101820] dark:border-brand-midnight-gold dark:hover:bg-brand-midnight-gold font-bold shadow-[inset_0_1px_0_rgb(255_255_255_/_0.18),0_2px_6px_-1px_rgb(16_46_74_/_0.12)]',
      secondary:
        'bg-theme-surface text-theme-heading border border-theme-border hover:bg-theme-bg hover:border-theme-link/50 dark:bg-brand-dark-elevated dark:text-brand-dark-heading dark:border-brand-dark-border dark:hover:bg-brand-dark-elevated-sec',
      outline:
        'bg-transparent text-theme-heading border border-theme-border hover:bg-theme-bg hover:border-theme-link/50 dark:text-brand-dark-body dark:border-brand-dark-border dark:hover:bg-brand-dark-elevated',
      ghost:
        'bg-transparent text-theme-heading border border-transparent hover:bg-theme-bg dark:text-brand-dark-heading dark:hover:bg-brand-dark-elevated',
      link:
        'bg-transparent text-theme-link underline-offset-4 hover:underline p-0 h-auto font-medium active:scale-100',
      danger:
        'bg-transparent text-theme-error border border-theme-error/30 hover:bg-theme-error/10',
    };

    const sizes = {
      sm: 'h-9 px-3.5 text-[13px]',
      md: 'h-10 px-5 text-sm',
      lg: 'h-12 px-6 text-[15px]',
      icon: 'h-10 w-10 p-0',
    };

    const combinedClassName = cn(
      baseStyles,
      variants[variant],
      variant !== 'link' && sizes[size],
      className
    );

    const spinner = isLoading ? (
      <svg
        className="h-4 w-4 animate-spin shrink-0"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
      </svg>
    ) : null;

    if (href) {
      return (
        <Link href={href} prefetch={true} className={combinedClassName}>
          {spinner}
          {children}
        </Link>
      );
    }

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={combinedClassName}
        {...props}
      >
        {spinner}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
