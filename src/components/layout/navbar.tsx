'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  X,
  ChevronDown,
  School,
  Building2,
  Calendar,
  Image as ImageIcon,
  BookOpen,
  FolderGit2,
  Video,
  Users2,
  Compass,
  Award,
  Sparkles,
  LogIn,
  LogOut,
  User,
  Shield,
  GraduationCap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { HydroSyncLogo } from '@/components/layout/logo';
import { NotificationBell } from '@/components/shared/notification-bell';
import { siteConfig } from '@/config/site';
import { cn } from '@/lib/utils';

type DropdownKey = 'institutions' | 'resources' | 'about' | null;

export function Navbar() {
  const pathname = usePathname() || '/';
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [openDropdown, setOpenDropdown] = React.useState<DropdownKey>(null);
  const [authUser, setAuthUser] = React.useState<{
    id: string;
    fullName: string;
    canAccessManagement: boolean;
    isInstructor: boolean;
  } | null>(null);
  const [mobileExpanded, setMobileExpanded] = React.useState<Record<string, boolean>>({
    institutions: false,
    resources: false,
    about: false,
  });

  React.useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.authenticated && data?.user) {
          setAuthUser({
            id: data.user.id || '',
            fullName: data.user.fullName || 'Account',
            canAccessManagement: Boolean(data.canAccessManagement),
            isInstructor: Boolean(data.isInstructor),
          });
        } else {
          setAuthUser(null);
        }
      })
      .catch(() => {
        if (active) setAuthUser(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const handlePublicLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setAuthUser(null);
      window.location.href = '/';
    } catch {
      window.location.href = '/';
    }
  };

  const institutionsRef = React.useRef<HTMLDivElement>(null);
  const resourcesRef = React.useRef<HTMLDivElement>(null);
  const aboutRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const scrolled = window.scrollY > 12;
          setIsScrolled((prev) => (prev !== scrolled ? scrolled : prev));
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  React.useEffect(() => {
    setIsMobileMenuOpen(false);
    setOpenDropdown(null);
  }, [pathname]);

  React.useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : 'unset';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMobileMenuOpen]);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        !institutionsRef.current?.contains(target) &&
        !resourcesRef.current?.contains(target) &&
        !aboutRef.current?.contains(target)
      ) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const toggleDropdown = (name: Exclude<DropdownKey, null>) => {
    setOpenDropdown((prev) => (prev === name ? null : name));
  };

  const toggleMobileGroup = (name: string) => {
    setMobileExpanded((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const institutionsSublinks = [
    {
      label: 'For Schools',
      href: '/for-schools',
      description: 'STEM labs, robotics modules & school workshops',
      icon: School,
    },
    {
      label: 'For Colleges',
      href: '/for-colleges',
      description: 'University MoUs, workshops & faculty programs',
      icon: Building2,
    },
  ];

  const resourcesSublinks = [
    {
      label: 'Events & Workshops',
      href: '/events',
      description: 'Upcoming technical seminars and bootcamps',
      icon: Calendar,
    },
    {
      label: 'Live Classes',
      href: '/live-classes',
      description: 'Scheduled interactive live technical sessions',
      icon: Video,
    },
    {
      label: 'Projects Showcase',
      href: '/projects',
      description: 'Hardware R&D prototypes and deployments',
      icon: FolderGit2,
    },
    {
      label: 'Hardware Gallery',
      href: '/gallery',
      description: 'Workshop moments and laboratory visual archive',
      icon: ImageIcon,
    },
    {
      label: 'Blog & Resources',
      href: '/blog',
      description: 'Technical articles, guides & study files',
      icon: BookOpen,
    },
  ];

  const aboutSublinks = [
    {
      label: 'About Us',
      href: '/about',
      description: 'Corporate profile, mission & capabilities',
      icon: Building2,
    },
    {
      label: 'Engineering Team',
      href: '/team',
      description: 'Leadership directory and technical specialists',
      icon: Users2,
    },
    {
      label: 'Certifications',
      href: '/certifications',
      description: 'Program completion standards & verification',
      icon: Award,
    },
    {
      label: 'Careers',
      href: '/careers',
      description: 'Open engineering and mentorship positions',
      icon: Compass,
    },
    {
      label: 'Partners & FAQ',
      href: '/partners',
      description: 'Academic alliances, reviews & answers',
      icon: BookOpen,
    },
  ];

  const isInstitutionsActive = ['/for-schools', '/for-colleges'].includes(pathname);
  const isResourcesActive = ['/events', '/live-classes', '/projects', '/gallery', '/blog'].includes(pathname);
  const isAboutActive = ['/about', '/team', '/certifications', '/careers', '/partners', '/faq', '/testimonials'].includes(pathname);

  const getNavLinkClass = (isActive: boolean) =>
    cn(
      'whitespace-nowrap px-2.5 2xl:px-3.5 py-2 rounded-md transition-colors text-[13.5px] 2xl:text-[14px] font-medium',
      isActive
        ? 'text-theme-link font-semibold dark:text-white dark:bg-brand-midnight-french/50'
        : 'text-theme-heading hover:text-theme-link hover:bg-theme-bg dark:hover:bg-brand-dark-elevated'
    );

  const renderDropdownMenu = (
    items: { label: string; href: string; description: string; icon: React.ElementType }[],
    label: string
  ) => (
    <div role="menu" aria-label={label} className="absolute top-full left-0 z-50 w-76 sm:w-80 pt-2">
      <div className="rounded-xl border border-theme-border bg-theme-surface dark:bg-theme-elevated p-2 shadow-md">
        {items.map((sublink) => (
          <Link
            key={sublink.href}
            href={sublink.href}
            role="menuitem"
            onClick={() => setOpenDropdown(null)}
            className={cn(
              'flex items-start gap-3 rounded-lg p-2.5 transition-[background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-theme-bg dark:hover:bg-brand-dark-elevated-sec',
              pathname === sublink.href && 'bg-theme-bg dark:bg-brand-midnight-french/40 font-medium'
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-theme-bg text-theme-link border border-theme-border mt-0.5">
              <sublink.icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold font-heading text-theme-heading">
                {sublink.label}
              </div>
              <p className="text-[12px] text-theme-muted leading-snug mt-0.5">
                {sublink.description}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full min-w-0 transition-colors duration-150 border-b border-theme-border bg-theme-surface dark:bg-theme-bg-alt',
        isScrolled ? 'h-16 shadow-sm' : 'h-[72px]'
      )}
    >
      <div className="w-full px-5 sm:px-8 lg:px-10 flex h-full items-center justify-between gap-4 2xl:gap-8">
        {/* Official Brand Logo */}
        <div className="shrink-0 min-w-0">
          <HydroSyncLogo isCompact={false} />
        </div>

        {/* Desktop Primary Navigation (Single Clean Row, Balanced Spacing) */}
        <nav aria-label="Primary Navigation" className="hidden xl:flex items-center gap-1 2xl:gap-2.5">
          <Link href="/" prefetch={true} className={getNavLinkClass(pathname === '/')}>
            Home
          </Link>
          <Link href="/courses" prefetch={true} className={getNavLinkClass(pathname.startsWith('/courses'))}>
            Courses
          </Link>
          <Link href="/internships" prefetch={true} className={getNavLinkClass(pathname.startsWith('/internships'))}>
            Internships
          </Link>
          <Link href="/services" prefetch={true} className={getNavLinkClass(pathname === '/services')}>
            Services
          </Link>

          {/* Institutions Dropdown */}
          <div
            ref={institutionsRef}
            className="relative"
            onMouseEnter={() => setOpenDropdown('institutions')}
            onMouseLeave={() => setOpenDropdown(null)}
          >
            <button
              type="button"
              onClick={() => toggleDropdown('institutions')}
              aria-haspopup="true"
              aria-expanded={openDropdown === 'institutions'}
              className={cn(getNavLinkClass(isInstitutionsActive), 'inline-flex items-center gap-1')}
            >
              <span>Institutions</span>
              <ChevronDown
                className={cn('h-3.5 w-3.5 transition-transform duration-150', openDropdown === 'institutions' && 'rotate-180')}
              />
            </button>
            {openDropdown === 'institutions' && renderDropdownMenu(institutionsSublinks, 'Institutions menu')}
          </div>

          {/* Resources Dropdown */}
          <div
            ref={resourcesRef}
            className="relative"
            onMouseEnter={() => setOpenDropdown('resources')}
            onMouseLeave={() => setOpenDropdown(null)}
          >
            <button
              type="button"
              onClick={() => toggleDropdown('resources')}
              aria-haspopup="true"
              aria-expanded={openDropdown === 'resources'}
              className={cn(getNavLinkClass(isResourcesActive), 'inline-flex items-center gap-1')}
            >
              <span>Resources</span>
              <ChevronDown
                className={cn('h-3.5 w-3.5 transition-transform duration-150', openDropdown === 'resources' && 'rotate-180')}
              />
            </button>
            {openDropdown === 'resources' && renderDropdownMenu(resourcesSublinks, 'Resources menu')}
          </div>

          {/* About Dropdown */}
          <div
            ref={aboutRef}
            className="relative"
            onMouseEnter={() => setOpenDropdown('about')}
            onMouseLeave={() => setOpenDropdown(null)}
          >
            <button
              type="button"
              onClick={() => toggleDropdown('about')}
              aria-haspopup="true"
              aria-expanded={openDropdown === 'about'}
              className={cn(getNavLinkClass(isAboutActive), 'inline-flex items-center gap-1')}
            >
              <span>About</span>
              <ChevronDown
                className={cn('h-3.5 w-3.5 transition-transform duration-150', openDropdown === 'about' && 'rotate-180')}
              />
            </button>
            {openDropdown === 'about' && renderDropdownMenu(aboutSublinks, 'Company menu')}
          </div>

          <Link href="/contact" prefetch={true} className={getNavLinkClass(pathname === '/contact')}>
            Contact
          </Link>
        </nav>

        {/* Desktop Header Actions */}
        <div className="hidden xl:flex items-center gap-1.5 2xl:gap-2.5 shrink-0">
          <ThemeToggle />
          <span className="h-5 w-px bg-theme-border mx-0.5" aria-hidden="true" />
          {authUser ? (
            <>
              {authUser.id && <NotificationBell userId={authUser.id} />}
              {authUser.canAccessManagement && (
                <Link
                  href="/admin"
                  className="whitespace-nowrap inline-flex items-center gap-1 px-2 2xl:px-2.5 py-1.5 rounded-md text-[13px] font-semibold text-theme-link hover:bg-theme-bg transition-colors"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Management</span>
                </Link>
              )}
              {authUser.isInstructor && !authUser.canAccessManagement && (
                <Link
                  href="/instructor"
                  className="whitespace-nowrap inline-flex items-center gap-1 px-2 2xl:px-2.5 py-1.5 rounded-md text-[13px] font-semibold text-theme-link hover:bg-theme-bg transition-colors"
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>Instructor</span>
                </Link>
              )}
              <Link
                href="/portal"
                className="whitespace-nowrap inline-flex items-center gap-1 px-2 2xl:px-2.5 py-1.5 rounded-md text-[13px] font-semibold text-theme-heading hover:bg-theme-bg transition-colors"
              >
                <User className="h-3.5 w-3.5" />
                <span className="max-w-[90px] 2xl:max-w-[120px] truncate">Portal · {authUser.fullName}</span>
              </Link>
              <button
                type="button"
                onClick={handlePublicLogout}
                className="inline-flex items-center justify-center p-1.5 rounded-md text-theme-muted hover:text-theme-error hover:bg-theme-bg transition-colors"
                aria-label="Sign Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="whitespace-nowrap inline-flex items-center gap-1 px-2 2xl:px-2.5 py-1.5 rounded-md text-[13px] font-semibold text-theme-body hover:text-theme-heading hover:bg-theme-bg transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
              <Link
                href="/signup"
                className="whitespace-nowrap inline-flex items-center px-2 2xl:px-2.5 py-1.5 rounded-md text-[13px] font-semibold text-theme-link hover:bg-theme-link/10 transition-colors"
              >
                Sign Up
              </Link>
            </>
          )}
          <Button href="/apply" variant="primary" size="sm" className="whitespace-nowrap">
            <span>Apply Now</span>
          </Button>
        </div>

        {/* Mobile Header Actions (< 1280px) */}
        <div className="flex xl:hidden items-center gap-2.5 shrink-0">
          {authUser?.id && <NotificationBell userId={authUser.id} />}
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-theme-border bg-theme-surface dark:bg-theme-elevated text-theme-heading hover:bg-theme-bg transition-colors"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Drawer"
          className="xl:hidden fixed inset-x-0 top-[72px] bottom-0 z-50 bg-theme-surface dark:bg-theme-bg border-b border-theme-border overflow-y-auto p-5 sm:p-6 flex flex-col justify-between"
        >
          <div className="space-y-1">
            <div className="mb-4 pb-4 border-b border-theme-divider">
              <Button href="/apply" variant="cta" size="md" className="w-full">
                <Sparkles className="h-4 w-4" />
                <span>Apply for Admission</span>
              </Button>
            </div>

            {[
              { label: 'Home', href: '/' },
              { label: 'Courses', href: '/courses' },
              { label: 'Internships', href: '/internships' },
              { label: 'Services', href: '/services' },
              { label: 'Contact Directory', href: '/contact' },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={cn(
                  'block px-3 py-2.5 rounded-md text-sm font-semibold transition-colors',
                  pathname === item.href
                    ? 'bg-theme-bg dark:bg-brand-midnight-french/40 text-theme-link dark:text-white'
                    : 'text-theme-heading hover:bg-theme-bg'
                )}
              >
                {item.label}
              </Link>
            ))}

            {[
              { key: 'institutions', title: 'Institutions', links: institutionsSublinks },
              { key: 'resources', title: 'Explore & Resources', links: resourcesSublinks },
              { key: 'about', title: 'Company & About', links: aboutSublinks },
            ].map((grp) => (
              <div key={grp.key} className="border-t border-theme-divider pt-2 mt-2">
                <button
                  type="button"
                  onClick={() => toggleMobileGroup(grp.key)}
                  className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold uppercase tracking-wider text-theme-muted hover:text-theme-heading"
                >
                  <span>{grp.title}</span>
                  <ChevronDown
                    className={cn('h-4 w-4 transition-transform duration-150', mobileExpanded[grp.key] && 'rotate-180')}
                  />
                </button>
                {mobileExpanded[grp.key] && (
                  <div className="mt-1 space-y-1 pl-3 border-l-2 border-theme-link/30 ml-3">
                    {grp.links.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="block px-3 py-2 rounded-md text-sm text-theme-heading hover:bg-theme-bg"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Account Sign In / Sign Up Links */}
            <div className="pt-4 mt-4 border-t border-theme-divider">
              {authUser ? (
                <div className="space-y-2">
                  {authUser.canAccessManagement && (
                    <Link
                      href="/admin"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-md text-sm font-semibold bg-theme-link/10 border border-theme-link/25 text-theme-link"
                    >
                      <Shield className="h-4 w-4" />
                      <span>Management Portal</span>
                    </Link>
                  )}
                  {authUser.isInstructor && !authUser.canAccessManagement && (
                    <Link
                      href="/instructor"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-md text-sm font-semibold bg-theme-link/10 border border-theme-link/25 text-theme-link"
                    >
                      <GraduationCap className="h-4 w-4" />
                      <span>Instructor Workspace</span>
                    </Link>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/portal"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-md text-sm font-semibold border border-theme-border text-theme-heading"
                    >
                      <User className="h-4 w-4" />
                      <span>Portal</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handlePublicLogout}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-md text-sm font-semibold border border-theme-error/30 text-theme-error"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-md text-sm font-semibold border border-theme-border text-theme-heading"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Sign In</span>
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-md text-sm font-semibold bg-theme-link/10 border border-theme-link/25 text-theme-link"
                  >
                    <span>Sign Up</span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="pt-6 mt-6 border-t border-theme-divider text-xs text-theme-muted space-y-1.5">
            <span className="font-semibold text-theme-heading block">{siteConfig.name}</span>
            <span>{siteConfig.contact.address}</span>
            <a
              href={`mailto:${siteConfig.contact.email}`}
              className="block text-theme-link hover:underline"
            >
              {siteConfig.contact.email}
            </a>
            {siteConfig.contact.phone && (
              <a
                href={`tel:${siteConfig.contact.phone.replace(/\s+/g, '')}`}
                className="block text-theme-link hover:underline"
              >
                {siteConfig.contact.phone}
              </a>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
