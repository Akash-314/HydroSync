'use client';

import * as React from 'react';
import { FileText, Download, ExternalLink, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ServiceDocumentRow, ServiceRow } from '@/lib/supabase/types';

export interface PublicServiceWithDocs extends ServiceRow {
  documents: ServiceDocumentRow[];
}

export function ServicesGrid({ services = [] }: { services: PublicServiceWithDocs[] }) {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {services.map((svc) => {
        const validDocs = (svc.documents || []).filter((d) => Boolean(d.file_url && d.file_url.trim()));
        const hasValidPdf = validDocs.length > 0;
        const isOpen = expandedId === svc.id;
        const descriptionText = svc.summary || svc.detailed_scope;

        return (
          <div
            key={svc.id}
            className="rounded-2xl border border-theme-border bg-theme-surface p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-3.5">
              {svc.image_url && (
                <div className="aspect-video overflow-hidden rounded-xl border border-theme-border bg-theme-bg">
                  <img
                    src={svc.image_url}
                    alt={svc.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {svc.category && (
                <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-mono bg-theme-link/10 text-theme-link">
                  {svc.category}
                </span>
              )}

              <h2 className="text-xl font-bold font-heading text-theme-heading leading-snug">
                {svc.title}
              </h2>

              {descriptionText && (
                <p className="text-sm text-theme-muted leading-relaxed whitespace-pre-line">
                  {descriptionText}
                </p>
              )}
            </div>

            {hasValidPdf && (
              <div className="pt-4 border-t border-theme-border space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setExpandedId(isOpen ? null : svc.id)}
                    aria-expanded={isOpen}
                    className="gap-1.5"
                  >
                    <FileText className="h-3.5 w-3.5 text-theme-link" />
                    <span>Details</span>
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </Button>
                </div>

                {isOpen && (
                  <div className="space-y-2 rounded-xl border border-theme-border bg-theme-bg p-3">
                    {validDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs py-1"
                      >
                        <span className="font-medium text-theme-heading truncate max-w-[180px]">
                          {doc.title}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={doc.file_url!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-theme-link hover:underline font-medium"
                          >
                            <span>Open</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          <a
                            href={doc.file_url!}
                            download
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-theme-surface border border-theme-border text-theme-heading hover:bg-theme-link/10 font-medium"
                          >
                            <Download className="h-3 w-3" />
                            <span>Download</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
