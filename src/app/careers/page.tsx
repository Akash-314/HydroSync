import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { getPageContentMap, getPublishedCareers } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Careers',
  description:
    'Published engineering and academic roles at HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function CareersPage() {
  const [pageMap, roles] = await Promise.all([
    getPageContentMap('careers'),
    getPublishedCareers(),
  ]);

  const hero = pageMap['hero'];

  return (
    <div>
      <PageHero
        eyebrow="Work With Us"
        title={hero?.title || 'Careers'}
        subtitle={
          hero?.subtitle ||
          'Open engineering, instruction, and R&D roles published by HydroSync Innovations LLP.'
        }
        breadcrumbs={[{ label: 'Careers' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          {roles.length === 0 ? (
            <ContentEmptyState
              eyebrow="Open Positions"
              title="No Open Roles Published Currently"
              description="Current job openings and mentorship positions appear here when hiring windows are open. You may also share your profile via our contact form."
              ctaLabel="Send General Application"
              ctaHref="/contact"
            />
          ) : (
            <div className="space-y-6">
              {roles.map((role) => {
                const reqs = Array.isArray(role.requirements) ? role.requirements.filter(Boolean) : [];
                return (
                  <div
                    key={role.id}
                    className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-4"
                  >
                    <div className="flex flex-wrap gap-2">
                      {role.department && (
                        <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-link/10 text-theme-link">
                          {role.department}
                        </span>
                      )}
                      {role.location && (
                        <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted">
                          {role.location}
                        </span>
                      )}
                      {role.employment_type && (
                        <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted">
                          {role.employment_type}
                        </span>
                      )}
                    </div>

                    <h2 className="text-2xl font-bold font-heading text-theme-heading">{role.title}</h2>

                    {role.description && (
                      <p className="text-sm text-theme-muted leading-relaxed whitespace-pre-line">
                        {role.description}
                      </p>
                    )}

                    {role.eligibility && (
                      <div className="pt-2">
                        <span className="text-xs font-mono uppercase text-theme-muted block mb-1">
                          Eligibility
                        </span>
                        <p className="text-sm text-theme-body">{role.eligibility}</p>
                      </div>
                    )}

                    {reqs.length > 0 && (
                      <div className="pt-2">
                        <span className="text-xs font-mono uppercase text-theme-muted block mb-1">
                          Requirements
                        </span>
                        <ul className="list-disc pl-5 text-sm text-theme-body space-y-1">
                          {reqs.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {role.applications_enabled !== false && (
                      <div className="pt-3 border-t border-theme-border">
                        <Link href="/contact">
                          <Button size="sm" className="gap-1.5">
                            Apply for Role <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
