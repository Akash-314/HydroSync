import * as React from 'react';
import { ShieldAlert, Home } from 'lucide-react';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';

export default function AccessDeniedPage() {
  return (
    <section className="py-24 sm:py-32">
      <Container className="max-w-lg text-center space-y-6">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 text-red-500 border border-red-500/20 mx-auto">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold font-heading text-theme-heading">
            Access Restricted
          </h1>
          <p className="text-sm text-theme-muted leading-relaxed">
            You do not have permission to view this area. Please return to the public website or sign in with an authorized account.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button href="/" variant="primary" size="md" className="gap-2">
            <Home className="h-4 w-4" />
            <span>Return to Home</span>
          </Button>
          <Button href="/account" variant="outline" size="md">
            <span>My Account</span>
          </Button>
        </div>
      </Container>
    </section>
  );
}
