'use client';

import React from 'react';
import Link from 'next/link';
import { Film, ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { EnrichedRecordedLecture } from '@/lib/supabase/services/learner-portal';

export function PortalLecturesClient({
  lectures,
  hasActiveInternship,
}: {
  lectures: EnrichedRecordedLecture[];
  hasActiveInternship: boolean;
}) {
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleOpenResource = async (lectureId: string) => {
    setDownloadingId(lectureId);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/learner/internship-lectures?resourceFor=${encodeURIComponent(lectureId)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (res.ok && data.success && data.signedUrl) {
        window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
      } else {
        setErrorMsg(data.message || 'Could not generate temporary note access link.');
      }
    } finally {
      setDownloadingId(null);
    }
  };

  if (lectures.length === 0) {
    return (
      <div className="rounded-2xl border border-theme-border bg-theme-surface p-8 text-center space-y-3">
        <Film className="h-7 w-7 mx-auto text-theme-link/70" />
        <h2 className="text-lg font-bold font-heading text-theme-heading">
          {hasActiveInternship
            ? 'No Recorded Lectures Published Yet'
            : 'No Active Internship Enrollment'}
        </h2>
        <p className="text-xs sm:text-sm text-theme-muted max-w-md mx-auto">
          {hasActiveInternship
            ? 'Recorded internship modules, video sessions, and downloadable PDF notes will appear here as soon as your mentor publishes them.'
            : 'Recorded internship lectures and PDF study packs are accessible strictly to participants with an active internship enrollment.'}
        </p>
        {!hasActiveInternship && (
          <div className="pt-2">
            <Link href="/internships">
              <Button size="sm" variant="outline">
                Explore Seasonal Internships
              </Button>
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-500">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {lectures.map((lec) => (
          <div
            key={lec.id}
            className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden flex flex-col justify-between"
          >
            <div>
              {lec.thumbnail_url && (
                <div className="aspect-video border-b border-theme-border bg-theme-bg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={lec.thumbnail_url}
                    alt={lec.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase">
                  {lec.module_number != null && (
                    <span className="px-2 py-0.5 rounded bg-theme-link/10 text-theme-link">
                      Module {lec.module_number}
                    </span>
                  )}
                  {lec.program_title && (
                    <span className="text-theme-muted">{lec.program_title}</span>
                  )}
                  {lec.batch_name && (
                    <span className="text-theme-muted">· {lec.batch_name}</span>
                  )}
                </div>

                <h3 className="text-base font-bold font-heading text-theme-heading">
                  {lec.title}
                </h3>

                {lec.description && (
                  <p className="text-xs text-theme-muted leading-relaxed">{lec.description}</p>
                )}
              </div>
            </div>

            {(lec.video_url || lec.resource_path) && (
              <div className="px-5 py-3.5 border-t border-theme-divider bg-theme-bg/50 flex flex-wrap items-center gap-2.5">
                {lec.video_url && (
                  <a
                    href={lec.video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-primary text-white text-xs font-medium hover:opacity-95"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Watch Lecture
                  </a>
                )}

                {lec.resource_path && (
                  <button
                    type="button"
                    disabled={downloadingId === lec.id}
                    onClick={() => handleOpenResource(lec.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface hover:bg-theme-elevated text-xs font-medium text-theme-heading cursor-pointer disabled:opacity-60"
                  >
                    <FileText className="h-3.5 w-3.5 text-theme-link" />
                    {downloadingId === lec.id
                      ? 'Preparing...'
                      : lec.resource_title || 'Download PDF / Notes'}
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
