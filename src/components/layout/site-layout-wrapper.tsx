'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';

const STANDALONE_ROUTES = ['/login', '/signup', '/register', '/reset-password'];

export function SiteLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const isStandalone =
    pathname.startsWith('/admin') ||
    STANDALONE_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

  if (isStandalone) {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 min-w-0">{children}</main>
      <Footer />
    </>
  );
}
