import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/config/site';
import { getPageContentMap, getActiveTeamMembers } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'About Us',
  description:
    'Company profile, engineering leadership, and operational overview of HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function AboutPage() {
  const [pageMap, teamRes] = await Promise.all([
    getPageContentMap('about'),
    getActiveTeamMembers(),
  ]);

  const hero = pageMap['hero'];
  const extraSections = Object.values(pageMap).filter((s) => s.section_key !== 'hero');
  const members = (teamRes.data || []).slice(0, 6);

  return (
    <div>
      <PageHero
        eyebrow="Company Profile"
        title={hero?.title || siteConfig.name}
        subtitle={hero?.subtitle || siteConfig.description}
        breadcrumbs={[{ label: 'About Us' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container className="space-y-14">
          {/* Verified Corporate Overview */}
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-8 space-y-4">
            <span className="text-xs font-mono uppercase tracking-wider text-theme-link">
              Corporate Identity
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold font-heading text-theme-heading">
              {siteConfig.name}
            </h2>
            <p className="text-sm sm:text-base text-theme-muted leading-relaxed">
              {hero?.content || siteConfig.description}
            </p>
            <div className="flex flex-wrap gap-6 pt-3 text-xs text-theme-muted font-mono border-t border-theme-border">
              <span>Location: {siteConfig.contact.address}</span>
              <span>Contact: {siteConfig.contact.email}</span>
              <span>Hours: {siteConfig.contact.workingHours}</span>
            </div>
          </div>

          {/* Admin-Managed Optional Sections (Vision, Mission, Story, Milestones, etc.) */}
          {extraSections.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {extraSections.map((sec) => (
                <div
                  key={sec.id}
                  className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-3"
                >
                  {sec.media_url && (
                    <img
                      src={sec.media_url}
                      alt={sec.title || ''}
                      className="w-full rounded-xl border border-theme-border aspect-video object-cover"
                    />
                  )}
                  {sec.title && (
                    <h3 className="text-xl font-bold font-heading text-theme-heading">
                      {sec.title}
                    </h3>
                  )}
                  {sec.subtitle && (
                    <p className="text-xs font-mono text-theme-link">{sec.subtitle}</p>
                  )}
                  {sec.content && (
                    <p className="text-sm text-theme-muted leading-relaxed whitespace-pre-line">
                      {sec.content}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Published Team Members (Rendered ONLY when records exist) */}
          {members.length > 0 && (
            <div className="space-y-6 pt-8 border-t border-theme-border">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold font-heading text-theme-heading">Leadership &amp; Team</h2>
                <Link href="/team" className="text-sm font-medium text-theme-link hover:underline inline-flex items-center gap-1">
                  Full directory <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {members.map((m) => (
                  <div key={m.id} className="rounded-xl border border-theme-border bg-theme-surface p-5 space-y-2">
                    <h3 className="font-bold text-theme-heading">{m.full_name}</h3>
                    {m.role && <p className="text-xs font-mono text-theme-link">{m.role}</p>}
                    {m.department && <p className="text-xs text-theme-muted">{m.department}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-4">
            <Link href="/services">
              <Button>Explore Services</Button>
            </Link>
            <Link href="/contact">
              <Button variant="outline">Contact Team</Button>
            </Link>
          </div>
        </Container>
      </section>
    </div>
  );
}
