import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { siteConfig } from '@/config/site';

export interface LogoProps {
  className?: string;
  isCompact?: boolean;
  showTagline?: boolean;
}

export function HydroSyncLogo({
  className,
  isCompact = false,
  showTagline = false,
}: LogoProps) {
  return (
    <Link
      href="/"
      aria-label={`${siteConfig.name} - Return to Homepage`}
      className={cn(
        'group inline-flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent rounded-md py-1',
        className
      )}
    >
      {/* Official HydroSync "H" Emblem (Transparent PNG) */}
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white/5 dark:bg-brand-dark-surface/80 p-0.5 border border-theme-border/40 dark:border-brand-dark-border/60 shadow-xs transition-colors duration-150 group-hover:border-theme-link/60">
        <Image
          src="/images/logo/hydrosync-logo-mark.png"
          alt="HydroSync Innovations LLP Official Logo Mark"
          width={40}
          height={40}
          className="h-full w-full object-contain"
          priority
        />
      </div>

      {/* Proportional Corporate Wordmark */}
      <div className={cn('flex flex-col', isCompact && 'hidden sm:flex')}>
        <span className="font-heading font-bold text-[17px] tracking-tight text-theme-heading leading-tight group-hover:text-brand-secondary transition-colors duration-150">
          Hydro<span className="text-brand-secondary dark:text-brand-dark-blue-accent">Sync</span>
        </span>
        <span className="text-[11px] font-medium text-theme-muted group-hover:text-theme-heading transition-colors duration-150 leading-none mt-0.5">
          Innovations LLP
        </span>
        {showTagline && (
          <span className="text-[10px] font-normal text-theme-muted/80 mt-0.5">
            {siteConfig.motto}
          </span>
        )}
      </div>
    </Link>
  );
}

export function HydroSyncFullLogoImage({
  className,
  width = 240,
  height = 80,
  priority = false,
}: {
  className?: string;
  width?: number;
  height?: number;
  priority?: boolean;
}) {
  return (
    <div className={cn('relative inline-block', className)}>
      {/* Light mode logo */}
      <Image
        src="/images/logo/hydrosync-logo.png"
        alt="HydroSync Innovations LLP Official Logo"
        width={width}
        height={height}
        className="block dark:hidden h-auto w-auto object-contain"
        priority={priority}
      />
      {/* Dark mode logo */}
      <Image
        src="/images/logo/hydrosync-logo-dark.png"
        alt="HydroSync Innovations LLP Official Logo"
        width={width}
        height={height}
        className="hidden dark:block h-auto w-auto object-contain"
        priority={priority}
      />
    </div>
  );
}


