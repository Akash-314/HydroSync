import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Container } from '@/components/ui/container';
import { getBlogPostBySlug } from '@/lib/supabase/services/catalog';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);
  if (!post) return { title: 'Article Not Found' };
  return {
    title: post.seo_title || post.title,
    description: post.seo_description || post.excerpt || undefined,
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);
  if (!post) notFound();

  const tags = Array.isArray(post.tags) ? post.tags.filter(Boolean) : [];

  return (
    <article className="py-12 md:py-20 bg-theme-bg text-theme-body">
      <Container className="max-w-3xl space-y-8">
        <div>
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-theme-muted hover:text-theme-link transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Blog
          </Link>
        </div>

        <header className="space-y-4">
          <div className="flex flex-wrap gap-2 text-xs font-mono text-theme-muted">
            {post.category && <span className="text-theme-link">{post.category}</span>}
            {post.author_name && <span>· {post.author_name}</span>}
            {post.read_time_minutes && <span>· {post.read_time_minutes} min read</span>}
            {post.published_at && (
              <span>
                ·{' '}
                {new Date(post.published_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            )}
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-heading text-theme-heading leading-tight">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="text-base sm:text-lg text-theme-muted leading-relaxed">
              {post.excerpt}
            </p>
          )}
        </header>

        {post.cover_image_url && (
          <img
            src={post.cover_image_url}
            alt={post.title}
            className="w-full rounded-2xl border border-theme-border object-cover max-h-[460px]"
          />
        )}

        {post.content && (
          <div className="prose-content text-base text-theme-body leading-relaxed whitespace-pre-line">
            {post.content}
          </div>
        )}

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-6 border-t border-theme-border">
            {tags.map((tag, idx) => (
              <span
                key={idx}
                className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-surface border border-theme-border text-theme-muted"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </Container>
    </article>
  );
}
