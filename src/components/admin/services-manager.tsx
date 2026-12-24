'use client';

import * as React from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  EyeOff,
  Archive,
  X,
  FileText,
  Upload,
  Loader2,
  ExternalLink,
  Wrench,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldLabel, MediaUploadField, StatusAlert } from '@/components/admin/cms-ui';
import { toSlug } from '@/lib/cms/validators';
import type { ContentStatus, ServiceDocumentRow, ServiceRow } from '@/lib/supabase/types';

interface DraftDoc {
  title: string;
  file_url: string;
  storage_path?: string | null;
  file_size_bytes?: number | null;
}

interface EnrichedService extends ServiceRow {
  documents?: ServiceDocumentRow[];
}

export function ServicesManager({ initialServices = [] }: { initialServices?: EnrichedService[] }) {
  const [services, setServices] = React.useState<EnrichedService[]>(initialServices);
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [showModal, setShowModal] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [uploadingPdf, setUploadingPdf] = React.useState(false);
  const pdfInputRef = React.useRef<HTMLInputElement>(null);

  // Form fields
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [summary, setSummary] = React.useState('');
  const [imageUrl, setImageUrl] = React.useState('');
  const [displayOrder, setDisplayOrder] = React.useState(0);
  const [documents, setDocuments] = React.useState<DraftDoc[]>([]);

  const reload = React.useCallback(async () => {
    try {
      const res = await fetch('/api/admin/services', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) setServices(data.services || []);
    } catch {}
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setCategory('');
    setSummary('');
    setImageUrl('');
    setDisplayOrder(0);
    setDocuments([]);
    setShowModal(false);
  };

  const openNew = () => {
    resetForm();
    setShowModal(true);
  };

  const openEdit = (svc: EnrichedService) => {
    setEditingId(svc.id);
    setTitle(svc.title);
    setSlug(svc.slug);
    setCategory(svc.category || '');
    setSummary(svc.summary || svc.detailed_scope || '');
    setImageUrl(svc.image_url || '');
    setDisplayOrder(svc.display_order || 0);
    setDocuments(
      (svc.documents || []).map((d) => ({
        title: d.title,
        file_url: d.file_url || '',
        storage_path: d.storage_path,
        file_size_bytes: d.file_size_bytes,
      }))
    );
    setShowModal(true);
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPdf(true);
    setMessage(null);

    try {
      const uploaded: DraftDoc[] = [];
      for (const file of files) {
        if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
          throw new Error(`"${file.name}" is not a PDF document.`);
        }
        const formData = new FormData();
        formData.append('file', file);
        formData.append('bucket', 'service-pdfs');
        formData.append('folder', 'brochures');

        const res = await fetch('/api/admin/media', { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || `Failed uploading ${file.name}`);
        }
        uploaded.push({
          title: file.name.replace(/\.pdf$/i, ''),
          file_url: data.file.url,
          storage_path: data.file.path,
          file_size_bytes: data.file.size,
        });
      }
      setDocuments((prev) => [...prev, ...uploaded]);
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'PDF upload failed', type: 'error' });
    } finally {
      setUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleSave = async (status: ContentStatus) => {
    if (!title.trim()) {
      setMessage({ text: 'Service title is required.', type: 'error' });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim() || toSlug(title),
        category: category.trim() || null,
        summary: summary.trim() || null,
        image_url: imageUrl.trim() || null,
        display_order: Number(displayOrder) || 0,
        documents,
        status,
        is_active: status === 'published',
      };

      const url = editingId ? `/api/admin/services/${editingId}` : '/api/admin/services';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Save failed');
      }

      setMessage({
        text:
          status === 'published'
            ? 'Service published with document attachments.'
            : status === 'archived'
              ? 'Service archived.'
              : 'Service draft saved.',
        type: 'success',
      });
      resetForm();
      reload();
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Error saving service', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete service "${name}" and its PDF references?`)) return;
    const res = await fetch(`/api/admin/services/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setServices((prev) => prev.filter((s) => s.id !== id));
      setMessage({ text: 'Service removed.', type: 'success' });
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-theme-link">
            Services &amp; Specifications
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            Services Management
          </h1>
          <p className="text-sm text-theme-muted mt-1">
            Publish compact service offerings with optional thumbnails and downloadable PDF brochures (`service-pdfs`).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a href="/services" target="_blank" rel="noopener noreferrer">
            <Button type="button" variant="outline" size="sm" className="gap-1.5">
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Public</span>
            </Button>
          </a>
          <Button type="button" onClick={openNew} size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" />
            <span>Add Service</span>
          </Button>
        </div>
      </div>

      <StatusAlert message={message} />

      {services.length === 0 ? (
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-12 text-center space-y-2">
          <Wrench className="h-8 w-8 text-theme-muted mx-auto opacity-60" />
          <p className="text-sm font-medium text-theme-heading">No services created yet</p>
          <p className="text-xs text-theme-muted">
            Click &ldquo;Add Service&rdquo; to create a service record and optionally attach one or more PDF documents.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((svc) => {
            const isPub = svc.status === 'published' && svc.is_active;
            const docs = svc.documents || [];
            return (
              <div
                key={svc.id}
                className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden flex flex-col justify-between"
              >
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    {svc.category ? (
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-mono bg-theme-link/10 text-theme-link">
                        {svc.category}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                        isPub
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : svc.status === 'archived'
                            ? 'bg-theme-bg text-theme-muted'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {isPub ? <CheckCircle2 className="h-3 w-3" /> : svc.status === 'archived' ? <Archive className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {svc.status}
                    </span>
                  </div>

                  {svc.image_url && (
                    <img
                      src={svc.image_url}
                      alt={svc.title}
                      className="w-full aspect-video object-cover rounded-xl border border-theme-border"
                    />
                  )}

                  <h3 className="text-base font-bold font-heading text-theme-heading">{svc.title}</h3>
                  {svc.summary && (
                    <p className="text-xs text-theme-muted line-clamp-2">{svc.summary}</p>
                  )}

                  {docs.length > 0 && (
                    <div className="pt-2 flex flex-wrap gap-1.5">
                      {docs.map((d) => (
                        <span
                          key={d.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-theme-bg border border-theme-border text-theme-heading"
                        >
                          <FileText className="h-3 w-3 text-theme-link" />
                          {d.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="px-5 py-3 border-t border-theme-divider flex items-center justify-between gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => openEdit(svc)} className="h-7 text-xs gap-1">
                    <Edit3 className="h-3 w-3" />
                    <span>Edit</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDelete(svc.id, svc.title)}
                    className="p-1.5 rounded-lg text-theme-error hover:bg-theme-error/10"
                    title="Delete service"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#07152B]/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-2xl p-6 space-y-5 shadow-md my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-theme-border">
              <h2 className="text-lg font-bold font-heading text-theme-heading">
                {editingId ? 'Edit Service' : 'Create Service'}
              </h2>
              <button type="button" onClick={resetForm} className="text-theme-muted hover:text-theme-heading">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <FieldLabel label="Service Title" required />
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!editingId) setSlug(toSlug(e.target.value));
                  }}
                  placeholder="e.g. Custom Embedded Firmware Engineering"
                  className="ds-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <FieldLabel label="Category" />
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Hardware R&D"
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="URL Slug" />
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="auto-generated"
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="Display Order" />
                  <input
                    type="number"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                    className="ds-input"
                  />
                </div>
              </div>

              <div>
                <FieldLabel label="Description" />
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Concise description displayed on the Services page..."
                  className="ds-textarea"
                />
              </div>

              <MediaUploadField
                label="Service Thumbnail Image"
                value={imageUrl}
                onChange={setImageUrl}
                bucket="program-media"
                folder="services"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
              />

              {/* Multiple PDF Attachments */}
              <div className="rounded-xl border border-theme-border bg-theme-bg p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-theme-heading">
                      PDF Documents ({documents.length})
                    </h3>
                    <p className="text-xs text-theme-muted">
                      Optional. Visitors will only see &ldquo;Details&rdquo; &amp; PDF download links when at least one valid PDF exists.
                    </p>
                  </div>
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    multiple
                    onChange={handlePdfUpload}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={uploadingPdf}
                    onClick={() => pdfInputRef.current?.click()}
                    className="gap-1.5 shrink-0"
                  >
                    {uploadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    <span>{uploadingPdf ? 'Uploading PDF...' : 'Upload PDF(s)'}</span>
                  </Button>
                </div>

                {documents.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {documents.map((doc, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-theme-border bg-theme-surface p-2.5"
                      >
                        <FileText className="h-4 w-4 text-theme-link shrink-0" />
                        <input
                          type="text"
                          value={doc.title}
                          onChange={(e) =>
                            setDocuments((prev) =>
                              prev.map((d, i) => (i === idx ? { ...d, title: e.target.value } : d))
                            )
                          }
                          placeholder="PDF Document Title"
                          className="ds-input h-9 text-xs flex-1"
                        />
                        <a
                          href={doc.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-theme-link hover:underline px-2 shrink-0"
                        >
                          Open
                        </a>
                        <button
                          type="button"
                          onClick={() => setDocuments((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 text-theme-error hover:bg-theme-error/10 rounded"
                          aria-label="Remove PDF"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-theme-border">
              <Button type="button" variant="ghost" onClick={resetForm}>
                Cancel
              </Button>
              {editingId && (
                <Button type="button" variant="outline" disabled={saving} onClick={() => handleSave('archived')}>
                  Archive
                </Button>
              )}
              <Button type="button" variant="outline" disabled={saving} onClick={() => handleSave('draft')}>
                Save Draft
              </Button>
              <Button type="button" disabled={saving} onClick={() => handleSave('published')}>
                {saving ? 'Saving...' : 'Publish'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
