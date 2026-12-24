import type { Metadata } from 'next';
import Link from 'next/link';
import { Calendar, MapPin, Video, ArrowRight, ExternalLink } from 'lucide-react';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { getPageContentMap, getOpenEvents } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Workshops & Events',
  description:
    'Upcoming technical workshops, engineering seminars, and hardware bootcamps hosted by HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function EventsPage() {
  const [pageMap, eventsRes] = await Promise.all([
    getPageContentMap('events'),
    getOpenEvents(),
  ]);

  const hero = pageMap['hero'];
  const events = eventsRes.data || [];

  return (
    <div>
      <PageHero
        eyebrow="Workshops & Seminars"
        title={hero?.title || 'Technical Events & Bootcamps'}
        subtitle={
          hero?.subtitle ||
          'Verified upcoming workshops, masterclasses, and campus engineering events.'
        }
        breadcrumbs={[{ label: 'Events' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          {events.length === 0 ? (
            <ContentEmptyState
              eyebrow="Events Schedule"
              title="No Events Scheduled Right Now"
              description="Upcoming technical workshops and institutional bootcamps will appear here once published."
              ctaLabel="Request Campus Workshop"
              ctaHref="/contact"
            />
          ) : (
            <div className="space-y-6">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  id={ev.slug}
                  className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-5"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className={ev.cover_image_url ? 'lg:col-span-8 space-y-3' : 'lg:col-span-12 space-y-3'}>
                      <div className="flex flex-wrap gap-2">
                        {ev.event_type && (
                          <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-link/10 text-theme-link">
                            {ev.event_type}
                          </span>
                        )}
                        {ev.category && (
                          <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted">
                            {ev.category}
                          </span>
                        )}
                        {ev.mode && (
                          <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted">
                            {ev.mode}
                          </span>
                        )}
                      </div>

                      <h2 className="text-2xl font-bold font-heading text-theme-heading">{ev.title}</h2>

                      {ev.description && (
                        <p className="text-sm text-theme-muted leading-relaxed whitespace-pre-line">
                          {ev.description}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-4 pt-2 text-xs text-theme-muted">
                        {ev.start_date && (
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-theme-link" />
                            {new Date(ev.start_date).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                            {ev.event_time ? ` · ${ev.event_time}` : ''}
                          </span>
                        )}
                        {ev.venue && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-theme-link" />
                            {ev.venue}
                          </span>
                        )}
                        {ev.speaker_name && (
                          <span className="inline-flex items-center gap-1.5">
                            <Video className="h-3.5 w-3.5 text-theme-link" />
                            Speaker: {ev.speaker_name}
                            {ev.speaker_title ? ` (${ev.speaker_title})` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {ev.cover_image_url && (
                      <div className="lg:col-span-4">
                        <img
                          src={ev.cover_image_url}
                          alt={ev.title}
                          className="w-full rounded-xl border border-theme-border aspect-video object-cover"
                        />
                      </div>
                    )}
                  </div>

                  {ev.is_open && (
                    <div className="pt-4 border-t border-theme-border flex flex-wrap items-center justify-between gap-4">
                      <div className="text-xs text-theme-muted font-mono">
                        {ev.max_seats ? `Capacity: ${ev.max_seats} Seats` : 'Registration Open'}
                      </div>
                      {ev.registration_link ? (
                        <a href={ev.registration_link} target="_blank" rel="noopener noreferrer">
                          <Button size="sm" className="gap-1.5">
                            Register Now <ExternalLink className="h-3.5 w-3.5" />
                          </Button>
                        </a>
                      ) : (
                        <Link href="/apply">
                          <Button size="sm" className="gap-1.5">
                            Register for Event <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
