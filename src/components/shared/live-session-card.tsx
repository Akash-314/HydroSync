import Link from 'next/link';
import { Calendar, Clock, User, Video, ExternalLink, Lock, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  formatSessionScheduleInZone,
  getSessionTypeLabel,
  validateZoomMeetingUrl,
} from '@/lib/supabase/services/live-sessions';
import type { LiveSessionRow } from '@/lib/supabase/types';

export interface EnrichedLiveSession extends Partial<LiveSessionRow> {
  id: string;
  title: string;
  program_title?: string | null;
  batch_name?: string | null;
  instructor_name?: string | null;
}

export function LiveSessionCard({
  session,
  isAuthorizedViewer = false,
}: {
  session: EnrichedLiveSession;
  isAuthorizedViewer?: boolean;
}) {
  const tz = session.timezone || 'Asia/Kolkata';
  const schedule = formatSessionScheduleInZone(session.starts_at, session.ends_at, tz);
  const typeLabel = getSessionTypeLabel(session.session_category, session.session_kind);

  const isCancelled = session.session_status === 'cancelled';
  const isPublished = session.status === 'published' && session.is_published !== false;
  const hasValidZoom =
    isAuthorizedViewer &&
    !isCancelled &&
    isPublished &&
    validateZoomMeetingUrl(session.meeting_url) === null;

  const statusBadgeClass = isCancelled
    ? 'bg-red-500/10 text-red-500 border-red-500/20'
    : session.session_status === 'live'
      ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
      : session.session_status === 'completed'
        ? 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'
        : 'bg-theme-link/10 text-theme-link border-theme-link/25';

  return (
    <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden flex flex-col justify-between">
      <div>
        {session.thumbnail_url ? (
          <div className="aspect-video border-b border-theme-border bg-theme-bg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={session.thumbnail_url}
              alt={session.title}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="px-6 pt-5 pb-3 border-b border-theme-divider bg-theme-bg/40 flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-theme-link font-semibold">
              {typeLabel}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${statusBadgeClass}`}>
              {session.session_status || 'scheduled'}
            </span>
          </div>
        )}

        <div className="p-6 space-y-3">
          {session.thumbnail_url && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-theme-link font-semibold">
                {typeLabel}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${statusBadgeClass}`}>
                {session.session_status || 'scheduled'}
              </span>
            </div>
          )}

          <h3 className="text-lg font-bold font-heading text-theme-heading leading-snug">
            {session.title}
          </h3>

          {(session.program_title || session.batch_name || session.institution_target) && (
            <p className="text-xs font-medium text-theme-heading">
              {[session.program_title, session.batch_name, session.institution_target]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}

          {session.description && (
            <p className="text-xs text-theme-muted leading-relaxed">{session.description}</p>
          )}

          <div className="space-y-1.5 pt-2 text-xs text-theme-muted">
            {schedule && (
              <>
                <p className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-theme-link shrink-0" />
                  <span>{schedule.dateLabel}</span>
                </p>
                <p className="flex items-center gap-2 font-mono text-[11px]">
                  <Clock className="h-3.5 w-3.5 text-theme-link shrink-0" />
                  <span>
                    {schedule.timeLabel} ({schedule.zoneLabel})
                  </span>
                </p>
              </>
            )}

            {session.instructor_name && (
              <p className="flex items-center gap-2">
                <User className="h-3.5 w-3.5 text-theme-link shrink-0" />
                <span>Instructor: {session.instructor_name}</span>
              </p>
            )}
          </div>

          {isAuthorizedViewer && session.additional_instructions && (
            <div className="mt-2 p-3 rounded-xl bg-theme-bg border border-theme-border text-xs text-theme-body">
              <strong className="text-theme-heading block mb-0.5">Session Instructions:</strong>
              <span>{session.additional_instructions}</span>
            </div>
          )}
        </div>
      </div>

      <div className="px-6 py-4 border-t border-theme-divider bg-theme-bg/40 flex flex-wrap items-center justify-between gap-3">
        {isAuthorizedViewer ? (
          <>
            <div>
              {!isCancelled && session.meeting_password && (
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-theme-heading">
                  <KeyRound className="h-3.5 w-3.5 text-theme-link" />
                  <span>Passcode: {session.meeting_password}</span>
                </div>
              )}
            </div>

            {hasValidZoom ? (
              <a href={session.meeting_url!} target="_blank" rel="noopener noreferrer">
                <Button type="button" size="sm" className="gap-1.5 text-xs">
                  <Video className="h-3.5 w-3.5" />
                  <span>Join Zoom Session</span>
                  <ExternalLink className="h-3 w-3" />
                </Button>
              </a>
            ) : (
              <span className="text-[11px] font-mono text-theme-muted">
                {isCancelled ? 'Session Cancelled' : 'Zoom Link Pending'}
              </span>
            )}
          </>
        ) : (
          <div className="w-full flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-theme-muted">
              <Lock className="h-3.5 w-3.5 text-theme-link" />
              <span>Enrolled participants only</span>
            </span>
            <Link href="/account" className="font-semibold text-theme-link hover:underline">
              Sign in to Join &rarr;
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
