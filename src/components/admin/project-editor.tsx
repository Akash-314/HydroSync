'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, ExternalLink } from 'lucide-react';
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
import type { ContentStatus, ProjectRow } from '@/lib/supabase/types';

export function ProjectEditor({
  initialProject,
  isNew = false,
}: {
  initialProject?: Partial<ProjectRow> | null;
  isNew?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const initialStatus: ContentStatus =
    initialProject?.status || (initialProject?.is_published ? 'published' : 'draft');

  // Essential identity
  const [title, setTitle] = React.useState(initialProject?.title || '');
  const [slug, setSlug] = React.useState(initialProject?.slug || '');
  const [slugEdited, setSlugEdited] = React.useState(Boolean(initialProject?.slug));
  const [status, setStatus] = React.useState<ContentStatus>(initialStatus);

  // Optional Details (no hardcoded fake defaults)
  const [category, setCategory] = React.useState(initialProject?.category || '');
  const [clientType, setClientType] = React.useState(initialProject?.client_type || '');
  const [problemStatement, setProblemStatement] = React.useState(initialProject?.problem_statement || '');
  const [technicalSolution, setTechnicalSolution] = React.useState(initialProject?.technical_solution || '');
  const [imageUrl, setImageUrl] = React.useState(initialProject?.image_url || '');
  const [documentationUrl, setDocumentationUrl] = React.useState(initialProject?.documentation_url || '');
  const [githubUrl, setGithubUrl] = React.useState(initialProject?.github_url || '');
  const [featured, setFeatured] = React.useState(initialProject?.featured ?? false);
  const [displayOrder, setDisplayOrder] = React.useState(initialProject?.display_order ?? 0);

  // Repeating Optional Arrays
  const [stack, setStack] = React.useState<string[]>(
    Array.isArray(initialProject?.stack) ? initialProject.stack : []
  );
  const [features, setFeatures] = React.useState<string[]>(
    Array.isArray(initialProject?.features) ? initialProject.features : []
  );
  const [outcomes, setOutcomes] = React.useState<string[]>(
    Array.isArray(initialProject?.outcomes) ? initialProject.outcomes : []
  );
  const [images, setImages] = React.useState<string[]>(
    Array.isArray(initialProject?.images) ? initialProject.images : []
  );

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (isNew && !slugEdited) {
      setSlug(toSlug(val));
    }
  };

  const persistProject = async (targetStatus: ContentStatus) => {
    setLoading(true);
    setMessage(null);

    if (!title.trim()) {
      setMessage({ text: 'Project title is required.', type: 'error' });
      setLoading(false);
      return;
    }

    const payload = {
      title: title.trim(),
      slug: (slug.trim() || toSlug(title)).toLowerCase(),
      category: category.trim() || null,
      client_type: clientType.trim() || null,
      problem_statement: problemStatement.trim() || null,
      technical_solution: technicalSolution.trim() || null,
      image_url: imageUrl.trim() || null,
      documentation_url: documentationUrl.trim() || null,
      github_url: githubUrl.trim() || null,
      stack,
      features,
      outcomes,
      images,
      featured,
      display_order: Number(displayOrder) || 0,
      status: targetStatus,
      is_published: targetStatus === 'published',
    };

    try {
      const url = isNew ? '/api/admin/projects' : `/api/admin/projects/${initialProject?.id}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save project');
      }

      setStatus(targetStatus);
      setMessage({
        text:
          targetStatus === 'published'
            ? 'Project published cleanly.'
            : targetStatus === 'archived'
              ? 'Project archived.'
              : 'Draft saved.',
        type: 'success',
      });

      if (isNew && data.project?.id) {
        router.push(`/admin/projects/${data.project.id}`);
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
    if (!initialProject?.id || !confirm('Are you sure you want to permanently delete this project?')) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/projects/${initialProject.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      router.push('/admin/projects');
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Delete error', type: 'error' });
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <EditorTopBar
        backHref="/admin/projects"
        backLabel="Back to Projects"
        title={isNew ? 'Add Project' : initialProject?.title || 'Edit Project'}
        subtitle="Only Project Title is required. Leave optional descriptions, links, or arrays empty if unavailable."
        status={status}
        loading={loading}
        previewOpen={previewOpen}
        onTogglePreview={() => setPreviewOpen(!previewOpen)}
        onSaveDraft={() => persistProject('draft')}
        onPublish={() => persistProject('published')}
        onArchive={isNew ? undefined : () => persistProject('archived')}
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
            Public Project Preview
          </span>
          <div className="rounded-xl border border-theme-border bg-theme-bg p-6 space-y-4">
            {imageUrl && (
              <img src={imageUrl} alt={title} className="w-full max-h-60 object-cover rounded-lg" />
            )}
            <div className="flex flex-wrap gap-2">
              {category && (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-theme-link/10 text-theme-link">
                  {category}
                </span>
              )}
              {clientType && (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-theme-surface border border-theme-border text-theme-muted">
                  {clientType}
                </span>
              )}
            </div>
            <h3 className="text-xl font-bold font-heading text-theme-heading">{title || 'Untitled Project'}</h3>
            {problemStatement && <p className="text-sm text-theme-body">{problemStatement}</p>}
            {technicalSolution && <p className="text-sm text-theme-muted">{technicalSolution}</p>}
            {stack.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {stack.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded text-xs font-mono bg-theme-surface border border-theme-border">
                    {s}
                  </span>
                ))}
              </div>
            )}
            {(documentationUrl || githubUrl) && (
              <div className="flex gap-3 pt-2">
                {documentationUrl && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-theme-link">
                    <ExternalLink className="h-3.5 w-3.5" /> Documentation
                  </span>
                )}
                {githubUrl && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-theme-link">
                    <ExternalLink className="h-3.5 w-3.5" /> Source / Repository
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <CollapsibleGroup
            title="Basic Information"
            description="Project title, optional domain category, and cover photo."
            defaultOpen
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Project Title" required />
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Sub-Surface Telemetry Node"
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="URL Slug" helper="Auto-generated if left blank" />
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(e.target.value);
                    }}
                    placeholder="sub-surface-telemetry-node"
                    className="ds-input font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Category / Engineering Domain" />
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Industrial IoT, Robotics, Edge AI"
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="Deployment Context / Client Type" />
                  <input
                    type="text"
                    value={clientType}
                    onChange={(e) => setClientType(e.target.value)}
                    placeholder="e.g. Commercial, Academic Lab, Internal R&D"
                    className="ds-input"
                  />
                </div>
              </div>

              <MediaUploadField
                label="Primary Project Image"
                value={imageUrl}
                onChange={setImageUrl}
                bucket="project-media"
                folder="projects"
              />
            </div>
          </CollapsibleGroup>

          <CollapsibleGroup
            title="Architecture, Features & Outcomes"
            description="Only populated fields and lists will display on the public website."
            defaultOpen={Boolean(problemStatement || technicalSolution || stack.length > 0)}
          >
            <div className="space-y-4">
              <div>
                <FieldLabel label="Overview / Problem Statement" />
                <textarea
                  rows={3}
                  value={problemStatement}
                  onChange={(e) => setProblemStatement(e.target.value)}
                  placeholder="Optional challenge or goal summary..."
                  className="ds-textarea"
                />
              </div>
              <div>
                <FieldLabel label="Technical Solution" />
                <textarea
                  rows={4}
                  value={technicalSolution}
                  onChange={(e) => setTechnicalSolution(e.target.value)}
                  placeholder="Optional hardware/software architecture details..."
                  className="ds-textarea"
                />
              </div>

              <StringListInput
                label="Technologies & Stack"
                items={stack}
                onChange={setStack}
                placeholder="e.g. ESP32, FreeRTOS, LoRaWAN..."
              />
              <StringListInput
                label="Key Features"
                items={features}
                onChange={setFeatures}
                placeholder="Add a verified project feature..."
              />
              <StringListInput
                label="Verified Project Outcomes"
                items={outcomes}
                onChange={setOutcomes}
                placeholder="Add an observed outcome..."
              />
            </div>
          </CollapsibleGroup>

          <CollapsibleGroup
            title="External Links & Additional Images"
            description="Documentation, GitHub repositories, and extra gallery URLs. Empty links hide buttons."
            defaultOpen={Boolean(documentationUrl || githubUrl || images.length > 0)}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Documentation URL" />
                  <input
                    type="url"
                    value={documentationUrl}
                    onChange={(e) => setDocumentationUrl(e.target.value)}
                    placeholder="https://..."
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="GitHub / Repository URL" />
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="ds-input"
                  />
                </div>
              </div>

              <StringListInput
                label="Additional Image URLs"
                items={images}
                onChange={setImages}
                placeholder="Paste verified image URL..."
              />
            </div>
          </CollapsibleGroup>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <h2 className="text-sm font-bold font-heading text-theme-heading uppercase tracking-wider border-b border-theme-border pb-3">
              Display Options
            </h2>

            <div>
              <FieldLabel label="Display Order Priority" helper="Lower numbers render first" />
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="ds-input"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-theme-border bg-theme-bg/50 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="mt-1 h-4 w-4 rounded accent-brand-primary"
              />
              <div>
                <span className="text-sm font-semibold text-theme-heading block">Featured on Homepage</span>
                <span className="text-[11px] text-theme-muted">
                  Show in the Featured Projects block when published.
                </span>
              </div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
