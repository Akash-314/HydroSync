'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, Download, Users, Calendar, MapPin, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  EditorTopBar,
  StatusAlert,
  CollapsibleGroup,
  FieldLabel,
  MediaUploadField,
  StringListInput,
} from '@/components/admin/cms-ui';
import { toSlug } from '@/lib/cms/validators';
import type { ContentStatus, EventRow, EventRegistrationRow } from '@/lib/supabase/types';

export function EventEditor({
  initialEvent,
  initialRegistrations = [],
  isNew = false,
}: {
  initialEvent?: Partial<EventRow> | null;
  initialRegistrations?: EventRegistrationRow[];
  isNew?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const initialStatus: ContentStatus =
    initialEvent?.status || (initialEvent?.is_open ? 'published' : 'draft');

  // Essential identity
  const [title, setTitle] = React.useState(initialEvent?.title || '');
  const [slug, setSlug] = React.useState(initialEvent?.slug || '');
  const [slugEdited, setSlugEdited] = React.useState(Boolean(initialEvent?.slug));
  const [status, setStatus] = React.useState<ContentStatus>(initialStatus);

  // Optional fields — no fabricated defaults
  const [category, setCategory] = React.useState(initialEvent?.category || '');
  const [eventType, setEventType] = React.useState(initialEvent?.event_type || '');
  const [description, setDescription] = React.useState(initialEvent?.description || '');
  const [coverImageUrl, setCoverImageUrl] = React.useState(initialEvent?.cover_image_url || '');

  // Schedule & Venue
  const [startDate, setStartDate] = React.useState(
    initialEvent?.start_date ? new Date(initialEvent.start_date).toISOString().slice(0, 16) : ''
  );
  const [endDate, setEndDate] = React.useState(
    initialEvent?.end_date ? new Date(initialEvent.end_date).toISOString().slice(0, 16) : ''
  );
  const [eventTime, setEventTime] = React.useState(initialEvent?.event_time || '');
  const [venue, setVenue] = React.useState(initialEvent?.venue || '');
  const [mode, setMode] = React.useState(initialEvent?.mode || '');
  const [registrationDeadline, setRegistrationDeadline] = React.useState(
    initialEvent?.registration_deadline
      ? new Date(initialEvent.registration_deadline).toISOString().slice(0, 16)
      : ''
  );
  const [registrationLink, setRegistrationLink] = React.useState(initialEvent?.registration_link || '');
  const [maxSeats, setMaxSeats] = React.useState(
    initialEvent?.max_seats !== null && initialEvent?.max_seats !== undefined
      ? String(initialEvent.max_seats)
      : ''
  );
  const [isOpen, setIsOpen] = React.useState(initialEvent?.is_open ?? false);

  // Speaker & Gallery
  const [speakerName, setSpeakerName] = React.useState(initialEvent?.speaker_name || '');
  const [speakerTitle, setSpeakerTitle] = React.useState(initialEvent?.speaker_title || '');
  const [galleryUrls, setGalleryUrls] = React.useState<string[]>(
    Array.isArray(initialEvent?.gallery_urls) ? initialEvent.gallery_urls : []
  );

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (isNew && !slugEdited) {
      setSlug(toSlug(val));
    }
  };

  const persistEvent = async (targetStatus: ContentStatus) => {
    setLoading(true);
    setMessage(null);

    if (!title.trim()) {
      setMessage({ text: 'Event title is required.', type: 'error' });
      setLoading(false);
      return;
    }

    const payload = {
      title: title.trim(),
      slug: (slug.trim() || toSlug(title)).toLowerCase(),
      category: category.trim() || null,
      event_type: eventType.trim() || null,
      description: description.trim() || null,
      cover_image_url: coverImageUrl.trim() || null,
      start_date: startDate ? new Date(startDate).toISOString() : null,
      end_date: endDate ? new Date(endDate).toISOString() : null,
      event_time: eventTime.trim() || null,
      venue: venue.trim() || null,
      mode: mode.trim() || null,
      registration_deadline: registrationDeadline ? new Date(registrationDeadline).toISOString() : null,
      registration_link: registrationLink.trim() || null,
      max_seats: maxSeats.trim() !== '' ? Number(maxSeats) : null,
      speaker_name: speakerName.trim() || null,
      speaker_title: speakerTitle.trim() || null,
      gallery_urls: galleryUrls.length > 0 ? galleryUrls : [],
      is_open: targetStatus === 'published' ? isOpen : false,
      status: targetStatus,
    };

    try {
      const url = isNew ? '/api/admin/events' : `/api/admin/events/${initialEvent?.id}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save event');
      }

      setStatus(targetStatus);
      setMessage({
        text:
          targetStatus === 'published'
            ? 'Event published to public catalog.'
            : targetStatus === 'archived'
              ? 'Event archived.'
              : 'Draft saved safely.',
        type: 'success',
      });

      if (isNew && data.event?.id) {
        router.push(`/admin/events/${data.event.id}`);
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
    if (!initialEvent?.id || !confirm('Are you sure you want to permanently delete this event?')) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/events/${initialEvent.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      router.push('/admin/events');
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Delete error', type: 'error' });
      setLoading(false);
    }
  };

  const handleExportRegistrations = () => {
    const headers = ['Registration ID', 'Full Name', 'Email', 'Phone', 'Institution', 'Attendees', 'Status', 'Registered Date'];
    const rows = initialRegistrations.map((r) => [
      r.registration_id,
      `"${(r.full_name || '').replace(/"/g, '""')}"`,
      r.email,
      r.phone,
      `"${(r.college || '').replace(/"/g, '""')}"`,
      r.number_of_attendees,
      r.status,
      new Date(r.created_at).toLocaleDateString(),
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'event'}-registrations.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-16">
      <EditorTopBar
        backHref="/admin/events"
        backLabel="Back to Events"
        title={isNew ? 'Create Event' : initialEvent?.title || 'Edit Event'}
        subtitle="Only Title and Start Date or Registration Availability are required to publish. Leave unneeded fields empty."
        status={status}
        loading={loading}
        previewOpen={previewOpen}
        onTogglePreview={() => setPreviewOpen(!previewOpen)}
        onSaveDraft={() => persistEvent('draft')}
        onPublish={() => persistEvent('published')}
        onArchive={isNew ? undefined : () => persistEvent('archived')}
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
          <div className="flex items-center justify-between border-b border-theme-border pb-3">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-theme-link">
              Public Event Preview (Only populated fields appear)
            </span>
            <span className="text-[11px] font-mono text-theme-muted">
              /events#{slug || 'slug'}
            </span>
          </div>

          <div className="rounded-xl border border-theme-border bg-theme-bg p-6 space-y-4">
            {coverImageUrl && (
              <img src={coverImageUrl} alt={title} className="w-full max-h-60 object-cover rounded-lg" />
            )}
            <div className="flex flex-wrap items-center gap-2">
              {eventType && (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-theme-link/10 text-theme-link border border-brand-primary/20">
                  {eventType}
                </span>
              )}
              {category && (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono text-theme-muted bg-theme-surface border border-theme-border">
                  {category}
                </span>
              )}
            </div>
            <h3 className="text-xl font-bold font-heading text-theme-heading">
              {title || 'Untitled Event'}
            </h3>
            {description && <p className="text-sm text-theme-body whitespace-pre-line">{description}</p>}
            <div className="flex flex-wrap gap-4 text-xs text-theme-muted">
              {startDate && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {new Date(startDate).toLocaleString()}
                </span>
              )}
              {venue && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {venue}
                </span>
              )}
              {mode && (
                <span className="inline-flex items-center gap-1.5">
                  <Video className="h-3.5 w-3.5" />
                  {mode}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {/* 1. Basic Information */}
          <CollapsibleGroup
            title="Basic Information"
            description="Core event identity, category, and optional cover visual."
            defaultOpen
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Event Title" required />
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Embedded Rust & STM32 Workshop"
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
                    placeholder="embedded-rust-stm32-workshop"
                    className="ds-input font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Event Type" />
                  <input
                    type="text"
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    placeholder="e.g. Workshop, Seminar, BootCamp"
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="Category / Topic" />
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. IoT & Edge AI"
                    className="ds-input"
                  />
                </div>
              </div>

              <div>
                <FieldLabel label="Event Description" />
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional overview of agenda, topics, and takeaways..."
                  className="ds-textarea"
                />
              </div>

              <MediaUploadField
                label="Event Cover Image"
                value={coverImageUrl}
                onChange={setCoverImageUrl}
                bucket="gallery"
                folder="events"
              />
            </div>
          </CollapsibleGroup>

          {/* 2. Schedule, Venue & Registration */}
          <CollapsibleGroup
            title="Schedule, Venue & Registration"
            description="All timing, venue, deadline, and registration configuration options."
            defaultOpen={Boolean(startDate || venue || mode || registrationLink)}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <FieldLabel label="Start Date & Time" />
                  <input
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="End Date & Time" />
                  <input
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="Display Time Label" />
                  <input
                    type="text"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    placeholder="e.g. 10:00 AM – 4:00 PM IST"
                    className="ds-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Venue / Virtual Platform" />
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="Optional physical address or Zoom/Meet platform"
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="Delivery Mode" />
                  <input
                    type="text"
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    placeholder="e.g. Offline, Online, Hybrid"
                    className="ds-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <FieldLabel label="Registration Deadline" />
                  <input
                    type="datetime-local"
                    value={registrationDeadline}
                    onChange={(e) => setRegistrationDeadline(e.target.value)}
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="Seat Capacity" />
                  <input
                    type="number"
                    min="1"
                    value={maxSeats}
                    onChange={(e) => setMaxSeats(e.target.value)}
                    placeholder="Optional limit"
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="External Registration URL" />
                  <input
                    type="url"
                    value={registrationLink}
                    onChange={(e) => setRegistrationLink(e.target.value)}
                    placeholder="Optional external link"
                    className="ds-input"
                  />
                </div>
              </div>
            </div>
          </CollapsibleGroup>

          {/* 3. Speaker & Gallery */}
          <CollapsibleGroup
            title="Speaker & Supporting Media"
            description="Optional speaker details and extra photo URLs."
            defaultOpen={Boolean(speakerName || galleryUrls.length > 0)}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel label="Speaker / Instructor Name" />
                  <input
                    type="text"
                    value={speakerName}
                    onChange={(e) => setSpeakerName(e.target.value)}
                    placeholder="Optional speaker name"
                    className="ds-input"
                  />
                </div>
                <div>
                  <FieldLabel label="Speaker Title & Affiliation" />
                  <input
                    type="text"
                    value={speakerTitle}
                    onChange={(e) => setSpeakerTitle(e.target.value)}
                    placeholder="Optional role or organization"
                    className="ds-input"
                  />
                </div>
              </div>

              <StringListInput
                label="Additional Gallery Image URLs"
                items={galleryUrls}
                onChange={setGalleryUrls}
                placeholder="Paste verified image URL..."
              />
            </div>
          </CollapsibleGroup>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <h2 className="text-sm font-bold font-heading text-theme-heading uppercase tracking-wider border-b border-theme-border pb-3">
              Registration & Visibility
            </h2>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-theme-border bg-theme-bg/50 cursor-pointer">
              <input
                type="checkbox"
                checked={isOpen}
                onChange={(e) => setIsOpen(e.target.checked)}
                className="mt-1 h-4 w-4 rounded accent-brand-primary"
              />
              <div>
                <span className="text-sm font-semibold text-theme-heading block">Accepting Registrations</span>
                <span className="text-[11px] text-theme-muted">
                  Enable live participant registration on the public Events page once published.
                </span>
              </div>
            </label>
          </div>

          {!isNew && (
            <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-theme-border pb-3">
                <h2 className="text-sm font-bold font-heading text-theme-heading uppercase tracking-wider flex items-center gap-2">
                  <Users className="h-4 w-4 text-brand-secondary" />
                  Participants ({initialRegistrations.length})
                </h2>
                {initialRegistrations.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportRegistrations}
                    className="h-7 px-2 text-[11px] gap-1"
                  >
                    <Download className="h-3 w-3" />
                    CSV
                  </Button>
                )}
              </div>

              {initialRegistrations.length === 0 ? (
                <p className="text-xs text-theme-muted py-4 text-center">
                  No participant registrations recorded for this event yet.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {initialRegistrations.map((reg) => (
                    <div key={reg.id} className="p-3 rounded-xl border border-theme-border bg-theme-bg/40 text-xs">
                      <div className="flex justify-between font-semibold text-theme-heading">
                        <span>{reg.full_name}</span>
                        <span className="font-mono text-[10px] text-theme-link">{reg.registration_id}</span>
                      </div>
                      <p className="text-theme-muted text-[11px] mt-0.5 truncate">
                        {reg.email} · {reg.phone}
                      </p>
                      <p className="text-theme-muted text-[11px] mt-0.5">{reg.college}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
