'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  EditorTopBar,
  StatusAlert,
  CollapsibleGroup,
  FieldLabel,
  StringListInput,
  MediaUploadField,
} from '@/components/admin/cms-ui';
import { toSlug } from '@/lib/cms/validators';
import type { ContentStatus, BlogPostRow } from '@/lib/supabase/types';

export function BlogEditor({
  initialPost,
  isNew = false,
}: {
  initialPost?: Partial<BlogPostRow> | null;
  isNew?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const initialStatus: ContentStatus =
    initialPost?.status || (initialPost?.is_published ? 'published' : 'draft');

  // Essential identity
  const [title, setTitle] = React.useState(initialPost?.title || '');
  const [slug, setSlug] = React.useState(initialPost?.slug || '');
  const [slugEdited, setSlugEdited] = React.useState(Boolean(initialPost?.slug));
  const [status, setStatus] = React.useState<ContentStatus>(initialStatus);

  // Content (required when publishing)
  const [excerpt, setExcerpt] = React.useState(initialPost?.excerpt || '');
  const [content, setContent] = React.useState(initialPost?.content || '');
  const [coverImageUrl, setCoverImageUrl] = React.useState(initialPost?.cover_image_url || '');

  // Optional Metadata
  const [authorName, setAuthorName] = React.useState(initialPost?.author_name || '');
  const [category, setCategory] = React.useState(initialPost?.category || '');
  const [readTimeMinutes, setReadTimeMinutes] = React.useState(
    initialPost?.read_time_minutes !== null && initialPost?.read_time_minutes !== undefined
      ? String(initialPost.read_time_minutes)
      : ''
  );
  const [tags, setTags] = React.useState<string[]>(
    Array.isArray(initialPost?.tags) ? initialPost.tags : []
  );
  const [seoTitle, setSeoTitle] = React.useState(initialPost?.seo_title || '');
  const [seoDescription, setSeoDescription] = React.useState(initialPost?.seo_description || '');

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (isNew && !slugEdited) {
      setSlug(toSlug(val));
    }
  };

  const persistPost = async (targetStatus: ContentStatus) => {
    setLoading(true);
    setMessage(null);

    if (!title.trim()) {
      setMessage({ text: 'Article title is required.', type: 'error' });
      setLoading(false);
      return;
    }

    if (targetStatus === 'published' && !content.trim()) {
      setMessage({ text: 'Published articles must have article content.', type: 'error' });
      setLoading(false);
      return;
    }

    const payload = {
      title: title.trim(),
      slug: (slug.trim() || toSlug(title)).toLowerCase(),
      excerpt: excerpt.trim() || null,
      content: content.trim() || null,
      cover_image_url: coverImageUrl.trim() || null,
      author_name: authorName.trim() || null,
      category: category.trim() || null,
      read_time_minutes: readTimeMinutes.trim() !== '' ? Number(readTimeMinutes) : null,
      tags,
      seo_title: seoTitle.trim() || null,
      seo_description: seoDescription.trim() || null,
      status: targetStatus,
      is_published: targetStatus === 'published',
    };

    try {
      const url = isNew ? '/api/admin/blog' : `/api/admin/blog/${initialPost?.id}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save article');
      }

      setStatus(targetStatus);
      setMessage({
        text:
          targetStatus === 'published'
            ? 'Article published to /blog.'
            : targetStatus === 'archived'
              ? 'Article archived.'
              : 'Draft saved.',
        type: 'success',
      });

      if (isNew && data.post?.id) {
        router.push(`/admin/blog/${data.post.id}`);
      } else {
        router.refresh();
      }
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Save error', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!initialPost?.id || !confirm('Are you sure you want to delete this article permanently?')) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/blog/${initialPost.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      router.push('/admin/blog');
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Delete error', type: 'error' });
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <EditorTopBar
        backHref="/admin/blog"
        backLabel="Back to Blog"
        title={isNew ? 'Write Article' : initialPost?.title || 'Edit Article'}
        subtitle="Save a Draft with just a Title. Article body is only required when publishing."
        status={status}
        loading={loading}
        previewOpen={previewOpen}
        onTogglePreview={() => setPreviewOpen(!previewOpen)}
        onSaveDraft={() => persistPost('draft')}
        onPublish={() => persistPost('published')}
        onArchive={isNew ? undefined : () => persistPost('archived')}
        extraActions={
          !isNew && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDelete}
              disabled={loading}
              className="gap-1.5 text-red-500 hover:bg-red-500/10 hover:text-red-600 border-red-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          )
        }
      />

      <StatusAlert message={message} />

      {previewOpen && (
        <div className="rounded-2xl border-2 border-brand-primary/30 bg-theme-surface p-6 space-y-4">
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-theme-link">
            Public Article Preview (/blog/{slug || 'slug'})
          </span>
          <div className="rounded-xl border border-theme-border bg-theme-bg p-6 space-y-4">
            {coverImageUrl && (
              <img src={coverImageUrl} alt={title} className="w-full max-h-64 object-cover rounded-lg" />
            )}
            <div className="flex flex-wrap gap-2 text-xs text-theme-muted">
              {category && <span className="font-mono text-theme-link">{category}</span>}
              {authorName && <span>· By {authorName}</span>}
              {readTimeMinutes && <span>· {readTimeMinutes} min read</span>}
            </div>
            <h3 className="text-2xl font-bold font-heading text-theme-heading">{title || 'Untitled Article'}</h3>
            {excerpt && <p className="text-sm text-theme-muted italic">{excerpt}</p>}
            {content && <div className="text-sm text-theme-body whitespace-pre-line">{content}</div>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <CollapsibleGroup
            title="Article Identity & Body"
            description="Title, URL slug, optional excerpt, cover image, and main article content."
            defaultOpen
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Article Title" required />
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Deterministic DMA Drivers on STM32"
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="URL Slug" helper="Auto-generated if blank" />
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(e.target.value);
                    }}
                    placeholder="deterministic-dma-drivers-stm32"
                    className="ds-input font-mono"
                  />
                </div>
              </div>

              <div>
                <FieldLabel label="Short Excerpt / Summary" />
                <textarea
                  rows={2}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="Optional concise summary for blog listing..."
                  className="ds-textarea"
                />
              </div>

              <MediaUploadField
                label="Cover Image"
                value={coverImageUrl}
                onChange={setCoverImageUrl}
                bucket="blog-media"
                folder="covers"
              />

              <div>
                <FieldLabel label="Article Content (Markdown supported)" helper="Required when publishing" />
                <textarea
                  rows={14}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your article content here..."
                  className="ds-textarea font-mono"
                />
              </div>
            </div>
          </CollapsibleGroup>

          <CollapsibleGroup
            title="SEO & Discovery Metadata"
            description="Optional custom search engine title and description."
            defaultOpen={Boolean(seoTitle || seoDescription)}
          >
            <div className="space-y-4">
              <div>
                <FieldLabel label="SEO Title" />
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder="Optional browser/search title"
                  className="ds-input"
                />
              </div>
              <div>
                <FieldLabel label="SEO Description" />
                <textarea
                  rows={2}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder="Optional search meta description"
                  className="ds-textarea"
                />
              </div>
            </div>
          </CollapsibleGroup>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <h2 className="text-sm font-bold font-heading text-theme-heading uppercase tracking-wider border-b border-theme-border pb-3">
              Authoring & Tags
            </h2>

            <div>
              <FieldLabel label="Category" />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Firmware, IoT, AI"
                className="ds-input"
              />
            </div>

            <div>
              <FieldLabel label="Author Name" />
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Optional author name"
                className="ds-input"
              />
            </div>

            <div>
              <FieldLabel label="Estimated Read Time (min)" />
              <input
                type="number"
                min="1"
                value={readTimeMinutes}
                onChange={(e) => setReadTimeMinutes(e.target.value)}
                placeholder="Optional minutes"
                className="ds-input"
              />
            </div>

            <StringListInput
              label="Article Tags"
              items={tags}
              onChange={setTags}
              placeholder="Add tag..."
            />
          </div>
        </div>
      </div>
    </div>
  );
}
