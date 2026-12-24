'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { User, Mail, CheckCircle2, LogOut, GraduationCap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AppUserRole } from '@/lib/supabase/types';

export function PortalProfileClient({
  user,
}: {
  user: {
    email: string;
    fullName: string;
    emailConfirmed: boolean;
    role: AppUserRole;
    isInstructor: boolean;
  };
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/');
      router.refresh();
    }
  };

  return (
    <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-theme-divider">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center text-theme-link shrink-0">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-heading text-theme-heading">{user.fullName}</h2>
            <p className="text-sm text-theme-muted flex flex-wrap items-center gap-2 mt-0.5">
              <Mail className="h-3.5 w-3.5 text-theme-link" />
              <span>{user.email}</span>
              {user.emailConfirmed && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-medium">
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.isInstructor && (
            <Link href="/instructor">
              <Button variant="outline" size="sm" className="gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 text-theme-link" />
                Instructor Dashboard
              </Button>
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            disabled={signingOut}
            className="gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            {signingOut ? 'Signing out...' : 'Sign Out'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl border border-theme-border bg-theme-bg space-y-1">
          <span className="font-mono uppercase text-[10px] text-theme-muted">Account Type</span>
          <p className="text-sm font-semibold text-theme-heading capitalize">
            {user.role === 'learner' ? 'Participant / Learner' : user.role}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-theme-border bg-theme-bg space-y-1">
          <span className="font-mono uppercase text-[10px] text-theme-muted">Security</span>
          <p className="text-sm font-semibold text-theme-heading">
            Email verification &amp; enrollment-scoped permissions enabled
          </p>
        </div>
      </div>
    </div>
  );
}
