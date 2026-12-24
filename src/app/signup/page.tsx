'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/theme-toggle';

export default function SignUpPage() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter your password.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Registration failed. Please try again.');
      }

      setSuccessMessage(data.message || 'Account created successfully! Redirecting...');
      setTimeout(() => {
        router.push(data.redirect || '/portal');
        router.refresh();
      }, 600);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setErrorMessage(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-theme-bg text-theme-body font-body">
      {/* Top Header */}
      <header className="px-5 sm:px-6 py-4 flex items-center justify-between border-b border-theme-border bg-theme-surface dark:bg-theme-bg-alt">
        <Link
          href="/"
          className="text-xs font-semibold text-theme-muted hover:text-theme-heading transition-colors"
        >
          &larr; Return to Public Website
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-xs font-semibold text-theme-link hover:underline hidden sm:inline"
          >
            Sign In
          </Link>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Form Container */}
      <main className="flex-1 flex items-center justify-center p-5 sm:p-6">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-7 sm:p-8 shadow-sm space-y-6">
            <div className="text-center space-y-3">
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-theme-bg border border-theme-border p-1.5 mx-auto">
                <Image
                  src="/images/logo/hydrosync-logo-mark.png"
                  alt="HydroSync Logo Mark"
                  width={48}
                  height={48}
                  className="h-full w-full object-contain"
                  priority
                />
              </div>
              <div>
                <h1 className="text-2xl font-heading font-bold text-theme-heading tracking-tight">
                  Create Your Account
                </h1>
                <p className="text-[13px] text-theme-muted mt-1">
                  Register to explore programs, workshops, and updates
                </p>
              </div>
            </div>

            {errorMessage && (
              <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-500 dark:text-red-400 text-xs flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{successMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="ds-label">
                    Full Name <span className="text-theme-error">*</span>
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-theme-muted" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="ds-input pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="ds-label">
                    Email Address <span className="text-theme-error">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-theme-muted" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="ds-input pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="ds-label">
                    Password (min. 8 characters) <span className="text-theme-error">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-theme-muted" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="ds-input pl-10 pr-10 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-theme-muted hover:text-theme-heading"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="ds-label">
                    Confirm Password <span className="text-theme-error">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-theme-muted" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="ds-input pl-10 font-mono"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 justify-center"
                  size="lg"
                >
                  {loading ? (
                    <span>Creating Account...</span>
                  ) : (
                    <>
                      <span>Create Account</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>

            <div className="pt-4 border-t border-theme-divider text-center space-y-2">
              <p className="text-[13px] text-theme-muted">
                Already registered?{' '}
                <Link href="/login" className="text-theme-link hover:underline font-semibold">
                  Sign in here
                </Link>
              </p>
              <div className="flex items-center justify-center gap-1.5 text-xs text-theme-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-theme-link" />
                <span>One-time registration &bull; Encrypted credentials</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-4 border-t border-theme-border/60 text-center text-xs text-theme-muted">
        <div className="flex flex-col sm:flex-row items-center justify-between max-w-5xl mx-auto gap-2">
          <span>&copy; {new Date().getFullYear()} HydroSync Innovations LLP. All rights reserved.</span>
          <Link href="/" className="hover:text-brand-secondary transition-colors">
            Return to Public Website &rarr;
          </Link>
        </div>
      </footer>
    </div>
  );
}
