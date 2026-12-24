'use client';

import * as React from 'react';
import { ExternalLink } from 'lucide-react';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import type { GalleryItemRow } from '@/lib/supabase/types';

export function GalleryGrid({ items = [] }: { items: GalleryItemRow[] }) {
  const categories = React.useMemo(
    () =>
      Array.from(
        new Set(items.map((i) => i.category).filter((v): v is string => Boolean(v)))
      ),
    [items]
  );
  const [selectedCategory, setSelectedCategory] = React.useState('ALL');

  const filtered = React.useMemo(() => {
    if (selectedCategory === 'ALL') return items;
    return items.filter((i) => i.category === selectedCategory);
  }, [items, selectedCategory]);

  if (items.length === 0) {
    return (
      <ContentEmptyState
        eyebrow="Media Archive"
        title="No Gallery Media Published Yet"
        description="Approved photographs and workshop albums will appear here once published."
        ctaLabel="View Events"
        ctaHref="/events"
      />
    );
  }

  return (
    <div className="space-y-8">
      {categories.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              selectedCategory === 'ALL'
                ? 'bg-brand-primary text-white border-brand-primary'
                : 'bg-theme-surface border-theme-border text-theme-muted hover:text-theme-heading'
            }`}
          >
            All ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item) => {
          const driveUrl = item.destination_url && item.destination_url.trim() ? item.destination_url.trim() : null;

          const cardInner = (
            <>
              {item.image_url && (
                <div className="aspect-video bg-theme-bg overflow-hidden border-b border-theme-border">
                  <img
                    src={item.image_url}
                    alt={item.alt_text || item.title}
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </div>
              )}

              <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  {item.category && (
                    <span className="text-[11px] font-mono uppercase tracking-wider text-theme-link block">
                      {item.category}
                    </span>
                  )}
                  <h2 className="text-base font-bold font-heading text-theme-heading group-hover:text-theme-link transition-colors">
                    {item.title}
                  </h2>
                  {item.caption && (
                    <p className="text-xs text-theme-muted leading-relaxed">{item.caption}</p>
                  )}
                </div>

                {driveUrl && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-theme-link pt-2">
                    <span>Open Drive Album</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </>
          );

          if (driveUrl) {
            return (
              <a
                key={item.id}
                href={driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-2xl border border-theme-border bg-theme-surface overflow-hidden flex flex-col hover:border-theme-link transition-colors"
              >
                {cardInner}
              </a>
            );
          }

          return (
            <div
              key={item.id}
              className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden flex flex-col"
            >
              {cardInner}
            </div>
          );
        })}
      </div>
    </div>
  );
}
