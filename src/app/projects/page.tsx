import type { Metadata } from 'next';
import { ExternalLink } from 'lucide-react';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { getPageContentMap, getPublishedProjects } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Projects Showcase',
  description:
    'Applied engineering projects, IoT hardware prototypes, and research implementations built by HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function ProjectsPage() {
  const [pageMap, projectsRes] = await Promise.all([
    getPageContentMap('projects'),
    getPublishedProjects(),
  ]);

  const hero = pageMap['hero'];
  const projects = projectsRes.data || [];

  return (
    <div>
      <PageHero
        eyebrow="Engineering Showcase"
        title={hero?.title || 'Projects & Deployments'}
        subtitle={
          hero?.subtitle ||
          'Published engineering prototypes, IoT deployments, and system architectures.'
        }
        breadcrumbs={[{ label: 'Projects' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          {projects.length === 0 ? (
            <ContentEmptyState
              eyebrow="Project Archive"
              title="No Projects Published Yet"
              description="Verified engineering case studies and hardware prototypes will appear here once published."
              ctaLabel="Discuss a Project"
              ctaHref="/contact"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {projects.map((proj) => {
                const stack = Array.isArray(proj.stack) ? proj.stack.filter(Boolean) : [];
                const features = Array.isArray(proj.features) ? proj.features.filter(Boolean) : [];
                const outcomes = Array.isArray(proj.outcomes) ? proj.outcomes.filter(Boolean) : [];

                return (
                  <div
                    key={proj.id}
                    className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 flex flex-col justify-between gap-6"
                  >
                    <div className="space-y-4">
                      {proj.image_url && (
                        <img
                          src={proj.image_url}
                          alt={proj.title}
                          className="w-full aspect-video object-cover rounded-xl border border-theme-border"
                        />
                      )}

                      <div className="flex flex-wrap gap-2">
                        {proj.category && (
                          <span className="px-2.5 py-0.5 rounded text-[11px] font-mono bg-theme-link/10 text-theme-link">
                            {proj.category}
                          </span>
                        )}
                        {proj.client_type && (
                          <span className="px-2.5 py-0.5 rounded text-[11px] font-mono bg-theme-bg border border-theme-border text-theme-muted">
                            {proj.client_type}
                          </span>
                        )}
                      </div>

                      <h2 className="text-xl sm:text-2xl font-bold font-heading text-theme-heading">
                        {proj.title}
                      </h2>

                      {(proj.problem_statement || proj.description) && (
                        <p className="text-sm text-theme-muted leading-relaxed">
                          {proj.problem_statement || proj.description}
                        </p>
                      )}

                      {proj.technical_solution && (
                        <p className="text-sm text-theme-body leading-relaxed">
                          {proj.technical_solution}
                        </p>
                      )}

                      {features.length > 0 && (
                        <div>
                          <span className="text-[11px] font-mono uppercase text-theme-muted block mb-1">
                            Features
                          </span>
                          <ul className="list-disc pl-5 text-xs text-theme-body space-y-1">
                            {features.map((f, i) => (
                              <li key={i}>{f}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {outcomes.length > 0 && (
                        <div>
                          <span className="text-[11px] font-mono uppercase text-theme-muted block mb-1">
                            Outcomes
                          </span>
                          <ul className="list-disc pl-5 text-xs text-theme-body space-y-1">
                            {outcomes.map((o, i) => (
                              <li key={i}>{o}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {stack.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {stack.map((tech, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded text-[11px] font-mono bg-theme-bg border border-theme-border text-theme-muted"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {(proj.documentation_url || proj.github_url) && (
                      <div className="flex flex-wrap gap-3 pt-4 border-t border-theme-border">
                        {proj.documentation_url && (
                          <a href={proj.documentation_url} target="_blank" rel="noopener noreferrer">
                            <Button variant="outline" size="sm" className="gap-1.5">
                              Documentation <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          </a>
                        )}
                        {proj.github_url && (
                          <a href={proj.github_url} target="_blank" rel="noopener noreferrer">
                            <Button variant="outline" size="sm" className="gap-1.5">
                              GitHub <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          </a>
                        )}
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
