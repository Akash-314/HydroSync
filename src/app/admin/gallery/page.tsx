'use client';

import * as React from 'react';
import {
  Image as ImageIcon,
  Plus,
  Trash2,
  CheckCircle2,
  EyeOff,
  Film,
  ExternalLink,
  X,
  FolderOpen,
  Info,
  Archive,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldLabel, MediaUploadField, StatusAlert } from '@/components/admin/cms-ui';
import { validateGoogleDriveUrl } from '@/lib/cms/validators';
import type { ContentStatus, GalleryItemRow } from '@/lib/supabase/types';

export default function AdminGalleryPage() {
  const [items, setItems] = React.useState<GalleryItemRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedCategory, setSelectedCategory] = React.useState<string>('all');
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Create / Edit modal state
  const [showModal, setShowModal] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [imageUrl, setImageUrl] = React.useState('');
  const [destinationUrl, setDestinationUrl] = React.useState('');
  const [videoUrl, setVideoUrl] = React.useState('');
  const [caption, setCaption] = React.useState('');
  const [altText, setAltText] = React.useState('');
  const [displayOrder, setDisplayOrder] = React.useState(0);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const fetchItems = React.useCallback(async () => {
    try {
      const res = await fetch('/api/admin/gallery');
      const data = await res.json();
      if (data.success) {
        setItems(data.items || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('');
    setImageUrl('');
    setDestinationUrl('');
    setVideoUrl('');
    setCaption('');
    setAltText('');
    setDisplayOrder(0);
    setShowModal(false);
  };

  const openEdit = (item: GalleryItemRow) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category || '');
    setImageUrl(item.image_url || '');
    setDestinationUrl(item.destination_url || '');
    setVideoUrl(item.video_url || '');
    setCaption(item.caption || '');
    setAltText(item.alt_text || '');
    setDisplayOrder(item.display_order || 0);
    setShowModal(true);
  };

  const handleSave = async (targetStatus: ContentStatus) => {
    if (!title.trim()) {
      setMessage({ text: 'Title is required.', type: 'error' });
      return;
    }

    const driveError = validateGoogleDriveUrl(destinationUrl);
    if (driveError) {
      setMessage({ text: driveError, type: 'error' });
      return;
    }

    setIsSubmitting(true);
    setMessage(null);
    try {
      const payload = {
        title: title.trim(),
        category: category.trim() || null,
        image_url: imageUrl.trim() || null,
        destination_url: destinationUrl.trim() || null,
        video_url: videoUrl.trim() || null,
        caption: caption.trim() || null,
        alt_text: altText.trim() || null,
        display_order: Number(displayOrder) || 0,
        status: targetStatus,
        is_published: targetStatus === 'published',
      };

      const url = editingId ? `/api/admin/gallery/${editingId}` : '/api/admin/gallery';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Error saving gallery item');
      }

      setMessage({
        text:
          targetStatus === 'published'
            ? 'Gallery item published.'
            : targetStatus === 'archived'
              ? 'Gallery item archived.'
              : 'Draft saved.',
        type: 'success',
      });
      resetForm();
      fetchItems();
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Save error', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to permanently remove this gallery item?')) return;
    try {
      const res = await fetch(`/api/admin/gallery/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setItems((prev) => prev.filter((i) => i.id !== id));
      }
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Delete failed', type: 'error' });
    }
  };

  const dynamicCategories = Array.from(
    new Set(items.map((i) => i.category).filter((c): c is string => Boolean(c)))
  );
  const filteredItems =
    selectedCategory === 'all'
      ? items
      : items.filter((i) => (i.category || '').toLowerCase() === selectedCategory.toLowerCase());

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-theme-link">
            Visual Media &amp; Drive Archives
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            Gallery Manager ({items.length})
          </h1>
          <p className="text-xs text-theme-muted mt-1">
            Upload thumbnails to the `gallery` bucket and optionally connect shared Google Drive folders or media links.
          </p>
        </div>

        <Button onClick={() => setShowModal(true)} className="gap-2 text-xs">
          <Plus className="h-4 w-4" />
          <span>Add Media Item</span>
        </Button>
      </div>

      <StatusAlert message={message} />

      {dynamicCategories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              selectedCategory === 'all'
                ? 'bg-brand-primary text-white border-brand-primary'
                : 'bg-theme-surface border-theme-border text-theme-muted hover:text-theme-heading'
            }`}
          >
            All ({items.length})
          </button>
          {dynamicCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                selectedCategory === cat
                  ? 'bg-brand-primary text-white border-brand-primary'
                  : 'bg-theme-surface border-theme-border text-theme-muted hover:text-theme-heading'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07152B]/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-md space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-theme-border pb-3">
              <h2 className="text-lg font-bold font-heading text-theme-heading">
                {editingId ? 'Edit Gallery Item' : 'Add Gallery Item'}
              </h2>
              <button type="button" onClick={resetForm} className="text-theme-muted hover:text-theme-heading">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <FieldLabel label="Media Title" required />
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. STM32 Workshop Session"
                  className="ds-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <FieldLabel label="Category" />
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Workshops, Laboratory"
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

              <MediaUploadField
                label="Thumbnail Image (`gallery` bucket)"
                value={imageUrl}
                onChange={setImageUrl}
                bucket="gallery"
                folder="thumbnails"
                accept="image/png,image/jpeg,image/webp"
              />

              <div className="space-y-2">
                <FieldLabel label="Google Drive URL (Destination Link)" />
                <input
                  type="url"
                  value={destinationUrl}
                  onChange={(e) => setDestinationUrl(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="ds-input"
                />
                <div className="rounded-xl border border-theme-border bg-theme-bg p-3 text-[11px] text-theme-muted flex items-start gap-2">
                  <Info className="h-3.5 w-3.5 text-theme-link shrink-0 mt-0.5" />
                  <span>
                    <strong>Required Sharing Settings:</strong> In Google Drive, click <em>Share</em> -&gt; under General Access choose <strong>Anyone with the link</strong> with role <strong>Viewer</strong> so visitors clicking the card can view photos cleanly.
                  </span>
                </div>
              </div>

              <div>
                <FieldLabel label="Description" />
                <textarea
                  rows={2}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Optional short description..."
                  className="ds-textarea"
                />
              </div>

              <div>
                <FieldLabel label="Optional Video URL" />
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="Optional direct video link"
                  className="ds-input"
                />
              </div>

              <div>
                <FieldLabel label="Image Alt Text" />
                <input
                  type="text"
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="Accessible description..."
                  className="ds-input"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-theme-border">
              <Button type="button" variant="ghost" onClick={resetForm}>
                Cancel
              </Button>
              {editingId && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => handleSave('archived')}
                >
                  Archive
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => handleSave('draft')}
              >
                Save Draft
              </Button>
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSave('published')}
              >
                {isSubmitting ? 'Saving...' : 'Publish'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-theme-muted">Loading gallery items...</div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-12 text-center space-y-2">
          <ImageIcon className="h-8 w-8 text-theme-muted mx-auto opacity-60" />
          <p className="text-sm font-medium text-theme-heading">No gallery media uploaded yet</p>
          <p className="text-xs text-theme-muted">
            Click &ldquo;Add Media Item&rdquo; to upload a thumbnail and optionally link a shared Google Drive folder.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => {
            const isPub = item.status === 'published' && item.is_published;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-video bg-theme-bg flex items-center justify-center relative overflow-hidden">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.alt_text || item.title}
                        className="w-full h-full object-cover"
                      />
                    ) : item.video_url ? (
                      <div className="flex flex-col items-center gap-1.5 text-theme-muted">
                        <Film className="h-8 w-8" />
                        <span className="text-[11px] font-mono">Video Link</span>
                      </div>
                    ) : (
                      <ImageIcon className="h-8 w-8 text-theme-muted opacity-40" />
                    )}
                    <span
                      className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                        isPub
                          ? 'bg-emerald-500/90 text-white'
                          : item.status === 'archived'
                            ? 'bg-zinc-600 text-white'
                            : 'bg-amber-500/90 text-white'
                      }`}
                    >
                      {isPub ? <CheckCircle2 className="h-3 w-3" /> : item.status === 'archived' ? <Archive className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {item.status || (isPub ? 'published' : 'draft')}
                    </span>
                  </div>

                  <div className="p-4 space-y-1.5">
                    {item.category && (
                      <span className="text-[10px] font-mono uppercase tracking-wider text-theme-link">
                        {item.category}
                      </span>
                    )}
                    <h3 className="text-sm font-bold text-theme-heading">{item.title}</h3>
                    {item.caption && <p className="text-xs text-theme-muted line-clamp-2">{item.caption}</p>}
                    {item.destination_url && (
                      <a
                        href={item.destination_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-theme-link hover:underline pt-1"
                      >
                        <FolderOpen className="h-3 w-3" />
                        <span>Google Drive Linked</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="px-4 pb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => openEdit(item)} className="h-7 text-xs">
                      Edit
                    </Button>
                    {item.video_url && (
                      <a
                        href={item.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-theme-link inline-flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-1.5 rounded-lg text-theme-error hover:bg-theme-error/10"
                    title="Delete item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
