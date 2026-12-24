'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  Plus,
  X,
  Upload,
  Eye,
  Save,
  Globe,
  Archive,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ContentStatus } from '@/lib/supabase/types';

export function EditorTopBar({
  backHref,
  backLabel,
  title,
  subtitle,
  status,
  onStatusChange,
  onSaveDraft,
  onPublish,
  onArchive,
  previewOpen,
  onTogglePreview,
  loading,
  isNew,
  extraActions,
}: {
  backHref: string;
  backLabel: string;
  title?: string;
  subtitle?: string;
  status: ContentStatus;
  onStatusChange?: (s: ContentStatus) => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  onArchive?: () => void;
  previewOpen?: boolean;
  onTogglePreview?: () => void;
  loading: boolean;
  isNew?: boolean;
  extraActions?: React.ReactNode;
}) {
  const statusBadgeClass =
    status === 'published'
      ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
      : status === 'archived'
        ? 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'
        : 'bg-amber-500/10 text-amber-500 border-amber-500/20';

  return (
    <div className="space-y-3 pb-4 border-b border-theme-border">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 text-xs font-semibold text-theme-muted hover:text-theme-heading transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{backLabel}</span>
          </Link>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold uppercase border ${statusBadgeClass}`}
          >
            {status}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
        {extraActions}

        {onTogglePreview && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onTogglePreview}
            className="gap-1.5 text-xs"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{previewOpen ? 'Hide Preview' : 'Preview'}</span>
          </Button>
        )}

        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() => {
            onStatusChange?.('draft');
            onSaveDraft();
          }}
          className="gap-1.5 text-xs"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{loading ? 'Saving...' : 'Save Draft'}</span>
        </Button>

        {!isNew && onArchive && status !== 'archived' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => {
              onStatusChange?.('archived');
              onArchive();
            }}
            className="gap-1.5 text-xs text-theme-muted hover:text-amber-500"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>Archive</span>
          </Button>
        )}

        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={loading}
          onClick={() => {
            onStatusChange?.('published');
            onPublish();
          }}
          className="gap-1.5 text-xs"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{status === 'published' && !isNew ? 'Update Published' : 'Publish'}</span>
        </Button>
      </div>
      </div>
      {(title || subtitle) && (
        <div>
          {title && (
            <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight">
              {title}
            </h1>
          )}
          {subtitle && <p className="text-xs text-theme-muted mt-0.5">{subtitle}</p>}
        </div>
      )}
    </div>
  );
}

export function StatusAlert({
  message,
}: {
  message: { text: string; type: 'success' | 'error' } | null;
}) {
  if (!message) return null;
  return (
    <div
      className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ${
        message.type === 'success'
          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
          : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
      }`}
    >
      {message.type === 'success' ? (
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
      ) : (
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
      )}
      <span className="leading-relaxed">{message.text}</span>
    </div>
  );
}

export function CollapsibleGroup({
  title,
  description,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string;
  description?: string;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-theme-bg/40 transition-colors"
      >
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold font-heading text-theme-heading">{title}</h3>
            {badge && (
              <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-theme-bg border border-theme-border text-theme-muted">
                {badge}
              </span>
            )}
          </div>
          {description && <p className="text-xs text-theme-muted mt-0.5">{description}</p>}
        </div>
        <ChevronDown
          className={`h-4 w-4 text-theme-muted shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="px-5 pb-5 pt-2 border-t border-theme-border/60 space-y-4">
          {children}
        </div>
      )}
    </div>
  );
}

export function FieldLabel({
  label,
  required = false,
  helper,
}: {
  label: string;
  required?: boolean;
  helper?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <label className="block text-[13px] font-semibold text-theme-heading">
        {label}
        {required ? (
          <span className="text-theme-error ml-1" title="Required">
            *
          </span>
        ) : (
          <span className="ml-1.5 text-[11px] font-normal text-theme-muted">(Optional)</span>
        )}
      </label>
      {helper && <span className="text-[11px] text-theme-muted">{helper}</span>}
    </div>
  );
}

export function StringListInput({
  label,
  items,
  onChange,
  placeholder = 'Add item...',
}: {
  label: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = React.useState('');

  const add = () => {
    const val = draft.trim();
    if (!val) return;
    if (!items.includes(val)) {
      onChange([...items, val]);
    }
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <FieldLabel label={label} />
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className="ds-input flex-1"
        />
        <Button type="button" size="md" variant="secondary" onClick={add} className="gap-1.5 shrink-0">
          <Plus className="h-3.5 w-3.5" />
          <span>Add</span>
        </Button>
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {items.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-theme-bg border border-theme-border text-xs text-theme-heading"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="text-theme-muted hover:text-red-500"
                aria-label={`Remove ${item}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function MediaUploadField({
  label,
  value,
  onChange,
  bucket = 'public-assets',
  folder = 'cms',
  accept = 'image/*,application/pdf',
  placeholder = 'https://... or upload a file',
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  bucket?: 'public-assets' | 'project-media' | 'gallery' | 'blog-media' | 'resource-files' | string;
  folder?: string;
  accept?: string;
  placeholder?: string;
}) {
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bucket', bucket);
      formData.append('folder', folder);

      const res = await fetch('/api/admin/media', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Upload failed');
      }
      if (data.file?.url) {
        onChange(data.file.url);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload error');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <FieldLabel label={label} />
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="ds-input flex-1"
        />
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleFile}
          className="hidden"
        />
        <Button
          type="button"
          size="md"
          variant="secondary"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="gap-1.5 shrink-0"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          <span>{uploading ? 'Uploading...' : 'Upload'}</span>
        </Button>
        {value && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange('')}
            className="text-xs text-red-500 px-2"
            title="Clear"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {error && <p className="text-[11px] text-red-500">{error}</p>}

      {value && /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(value) && (
        <div className="mt-2 rounded-xl border border-theme-border overflow-hidden bg-theme-bg max-w-xs aspect-video">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt={label} className="w-full h-full object-cover" />
        </div>
      )}
    </div>
  );
}
