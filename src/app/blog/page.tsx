import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, FileText, ExternalLink } from 'lucide-react';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import {
  getPageContentMap,
  getPublishedBlogPosts,
  getPublishedLearningResources,
} from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Blog & Learning Resources',
  description:
    'Published engineering articles, firmware notes, and downloadable technical resources from HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function BlogPage() {
  const [pageMap, posts, resources] = await Promise.all([
    getPageContentMap('blog'),
    getPublishedBlogPosts(),
    getPublishedLearningResources(),
  ]);

  const hero = pageMap['hero'];

  return (
    <div>
      <PageHero
        eyebrow="Articles & Technical Resources"
        title={hero?.title || 'Blog & Resources'}
        subtitle={
          hero?.subtitle ||
          'Engineering articles, technical guides, and downloadable documentation.'
        }
        breadcrumbs={[{ label: 'Blog & Resources' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container className="space-y-16">
          {posts.length === 0 && resources.length === 0 ? (
            <ContentEmptyState
              eyebrow="Editorial & Guides"
              title="No Articles or Resources Published Yet"
              description="Technical articles and downloadable study guides will appear here once published."
              ctaLabel="Explore Courses"
              ctaHref="/courses"
            />
          ) : (
            <>
              {posts.length > 0 && (
                <div className="space-y-8">
                  <h2 className="text-2xl sm:text-3xl font-bold font-heading text-theme-heading">
                    Technical Articles
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {posts.map((post) => (
                      <Link
                        key={post.id}
                        href={`/blog/${post.slug}`}
                        className="group rounded-2xl border border-theme-border bg-theme-surface overflow-hidden flex flex-col justify-between hover:border-theme-link/50 transition-colors"
                      >
                        <div>
                          {post.cover_image_url && (
                            <img
                              src={post.cover_image_url}
                              alt={post.title}
                              className="w-full aspect-video object-cover border-b border-theme-border"
                            />
                          )}
                          <div className="p-6 space-y-3">
                            <div className="flex flex-wrap gap-2 text-[11px] font-mono text-theme-muted">
                              {post.category && (
                                <span className="text-theme-link">{post.category}</span>
                              )}
                              {post.read_time_minutes && (
                                <span>· {post.read_time_minutes} min read</span>
                              )}
                            </div>

                            <h3 className="text-lg font-bold font-heading text-theme-heading group-hover:text-theme-link transition-colors">
                              {post.title}
                            </h3>

                            {post.excerpt && (
                              <p className="text-sm text-theme-muted leading-relaxed line-clamp-3">
                                {post.excerpt}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="px-6 py-4 border-t border-theme-border text-xs font-medium text-theme-link flex items-center justify-between">
                          <span>Read Article</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {resources.length > 0 && (
                <div className="space-y-8 pt-8 border-t border-theme-border">
                  <h2 className="text-2xl sm:text-3xl font-bold font-heading text-theme-heading">
                    Learning Resources &amp; Downloads
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {resources.map((res) => (
                      <div
                        key={res.id}
                        className="rounded-2xl border border-theme-border bg-theme-surface p-6 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          {res.category && (
                            <span className="text-[11px] font-mono uppercase tracking-wider text-theme-link">
                              {res.category}
                            </span>
                          )}
                          <h3 className="text-lg font-bold font-heading text-theme-heading">
                            {res.title}
                          </h3>
                          {res.description && (
                            <p className="text-sm text-theme-muted">{res.description}</p>
                          )}
                        </div>

                        {(res.file_url || res.external_url) && (
                          <div className="flex flex-wrap gap-3 pt-2">
                            {res.file_url && (
                              <a href={res.file_url} target="_blank" rel="noopener noreferrer">
                                <Button size="sm" variant="outline" className="gap-1.5">
                                  <FileText className="h-3.5 w-3.5" />
                                  Download Resource
                                </Button>
                              </a>
                            )}
                            {res.external_url && (
                              <a href={res.external_url} target="_blank" rel="noopener noreferrer">
                                <Button size="sm" variant="outline" className="gap-1.5">
                                  Open Link <ExternalLink className="h-3.5 w-3.5" />
                                </Button>
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </Container>
      </section>
    </div>
  );
}
