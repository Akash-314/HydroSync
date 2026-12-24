import Link from 'next/link';
import { ArrowRight, Calendar, MapPin, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { siteConfig } from '@/config/site';
import {
  getPageContentMap,
  getPublishedServices,
  getPublishedCourses,
  getActiveInternshipPrograms,
  getPublishedProjects,
  getOpenEvents,
  getPublishedTestimonials,
  getActivePartners,
} from '@/lib/supabase/services/catalog';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [
    pageMap,
    servicesRes,
    coursesRes,
    internshipsRes,
    projectsRes,
    eventsRes,
    testimonialsRes,
    partnersRes,
  ] = await Promise.all([
    getPageContentMap('home'),
    getPublishedServices(),
    getPublishedCourses(),
    getActiveInternshipPrograms(),
    getPublishedProjects(),
    getOpenEvents(),
    getPublishedTestimonials(true),
    getActivePartners(),
  ]);

  const heroSection = pageMap['hero'];
  const services = servicesRes.data || [];
  const allCourses = coursesRes.data || [];
  const featuredCourses = allCourses.some((c) => c.featured)
    ? allCourses.filter((c) => c.featured).slice(0, 6)
    : allCourses.slice(0, 6);
  const internships = (internshipsRes.data || []).slice(0, 4);
  const allProjects = projectsRes.data || [];
  const featuredProjects = allProjects.some((p) => p.featured)
    ? allProjects.filter((p) => p.featured).slice(0, 4)
    : allProjects.slice(0, 4);
  const events = (eventsRes.data || []).slice(0, 3);
  const testimonials = (testimonialsRes.data || []).slice(0, 3);
  const partners = partnersRes.data || [];

  const heroTitle =
    heroSection?.title || 'Embedded Systems Engineering, Mentored Internships & STEM Training';
  const heroSubtitle = heroSection?.subtitle || siteConfig.description;
  const heroMediaUrl = heroSection?.media_url || null;
  const primaryCtaText = heroSection?.cta_text || 'Explore Courses';
  const primaryCtaUrl = heroSection?.cta_url || '/courses';
  const secondaryCtaText = heroSection?.secondary_cta_text || 'Contact Us';
  const secondaryCtaUrl = heroSection?.secondary_cta_url || '/contact';

  const hasAnyCatalogContent =
    services.length > 0 ||
    featuredCourses.length > 0 ||
    internships.length > 0 ||
    featuredProjects.length > 0 ||
    events.length > 0;

  return (
    <div className="bg-theme-bg text-theme-body">
      {/* 1. HERO SECTION */}
      <section className="border-b border-theme-border bg-theme-surface dark:bg-theme-bg-alt py-12 sm:py-16 lg:py-24">
        <Container>
          <div
            className={
              heroMediaUrl
                ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center'
                : 'max-w-3xl'
            }
          >
            <div className={heroMediaUrl ? 'lg:col-span-7 space-y-6 reveal-fade-up' : 'space-y-6 reveal-fade-up'}>
              <h1 className="ds-hero-h1">
                {heroSection?.title ? (
                  heroTitle
                ) : (
                  <>
                    Embedded Systems Engineering,{' '}
                    <span className="font-editorial-italic text-brand-primary dark:text-brand-midnight-yellow">
                      Mentored
                    </span>{' '}
                    Internships &amp; STEM Training
                  </>
                )}
              </h1>

              {heroSubtitle && (
                <p className="ds-prose text-theme-muted">
                  {heroSubtitle}
                </p>
              )}

              {(primaryCtaText || secondaryCtaText) && (
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {primaryCtaText && primaryCtaUrl && (
                    <Link href={primaryCtaUrl} className="group">
                      <Button variant="cta" size="lg" className="gap-2">
                        <span>{primaryCtaText}</span>
                        <ArrowRight className="h-4 w-4 link-nudge-icon transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]" />
                      </Button>
                    </Link>
                  )}
                  {secondaryCtaText && secondaryCtaUrl && (
                    <Link href={secondaryCtaUrl}>
                      <Button variant="ghost" size="lg">
                        {secondaryCtaText}
                      </Button>
                    </Link>
                  )}
                </div>
              )}
            </div>

            {heroMediaUrl && (
              <div className="lg:col-span-5 reveal-fade-up reveal-delay-1">
                <div className="rounded-xl overflow-hidden border border-theme-border bg-theme-bg">
                  <img
                    src={heroMediaUrl}
                    alt={heroTitle}
                    className="w-full h-auto object-cover max-h-[420px]"
                  />
                </div>
              </div>
            )}
          </div>
        </Container>
      </section>

      {!hasAnyCatalogContent && (
        <section className="ds-section border-b border-theme-divider">
          <Container className="space-y-8">
            <div className="max-w-2xl space-y-2">
              <span className="ds-meta text-theme-link">Core Work Areas</span>
              <h2 className="ds-h2">What HydroSync Builds and Teaches</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[
                {
                  title: 'Hardware R&D & Prototyping',
                  summary:
                    'Custom PCB bring-up, ARM Cortex-M and ESP32 firmware, and field telemetry architectures.',
                  href: '/services',
                  linkLabel: 'View engineering services',
                },
                {
                  title: 'Technical Training Cohorts',
                  summary:
                    'Structured instructor-led training in embedded C, RTOS, sensor interfacing, and edge deployment.',
                  href: '/courses',
                  linkLabel: 'Browse courses',
                },
                {
                  title: 'Seasonal Engineering Internships',
                  summary:
                    'Summer and winter project cycles with mentored hardware builds and recorded technical modules.',
                  href: '/internships',
                  linkLabel: 'Explore internships',
                },
                {
                  title: 'School & College STEM Labs',
                  summary:
                    'Continuous institutional robotics workshops, lab setup consulting, and campus technical events.',
                  href: '/for-colleges',
                  linkLabel: 'Institutional programs',
                },
              ].map((area) => (
                <Link
                  key={area.title}
                  href={area.href}
                  className="group ds-card card-interactive flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <h3 className="ds-card-title group-hover:text-theme-link transition-colors duration-150">
                      {area.title}
                    </h3>
                    <p className="ds-support">{area.summary}</p>
                  </div>
                  <span className="link-nudge text-sm font-semibold text-theme-link">
                    {area.linkLabel} <ArrowRight className="h-3.5 w-3.5 link-nudge-icon" />
                  </span>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* 2. SERVICES */}
      {services.length > 0 && (
        <section className="ds-section">
          <Container className="space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="ds-meta font-semibold text-theme-link">
                  Engineering Services
                </span>
                <h2 className="ds-h2 mt-1.5">Capabilities &amp; Consulting</h2>
              </div>
              <Link
                href="/services"
                className="text-sm font-semibold text-theme-link hover:underline inline-flex items-center gap-1"
              >
                View all services <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {services.slice(0, 6).map((svc) => (
                <div
                  key={svc.id}
                  className="ds-card flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {svc.image_url && (
                      <img
                        src={svc.image_url}
                        alt={svc.title}
                        className="w-full aspect-video object-cover rounded-xl border border-theme-border"
                      />
                    )}
                    {svc.category && (
                      <span className="inline-block ds-meta text-theme-link">
                        {svc.category}
                      </span>
                    )}
                    <h3 className="ds-card-title">{svc.title}</h3>
                    {svc.summary && <p className="ds-support">{svc.summary}</p>}
                  </div>
                  {svc.cta_text && svc.cta_url && (
                    <Link
                      href={svc.cta_url}
                      className="text-sm font-semibold text-theme-link inline-flex items-center gap-1 hover:underline"
                    >
                      {svc.cta_text} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* 3. FEATURED COURSES */}
      {featuredCourses.length > 0 && (
        <section className="ds-section bg-theme-surface dark:bg-theme-bg-alt">
          <Container className="space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="ds-meta font-semibold text-theme-link">
                  Technical Programs
                </span>
                <h2 className="ds-h2 mt-1.5">Training &amp; Courses</h2>
              </div>
              <Link
                href="/courses"
                className="text-sm font-semibold text-theme-link hover:underline inline-flex items-center gap-1"
              >
                Browse all courses <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredCourses.map((course) => {
                const durationLabel =
                  course.duration_label ||
                  (course.duration_weeks ? `${course.duration_weeks} Weeks` : null);
                return (
                  <Link
                    key={course.id}
                    href={`/courses/${course.slug}`}
                    className="group ds-card flex flex-col justify-between gap-5 hover:border-theme-link"
                  >
                    <div className="space-y-3">
                      {course.cover_image_url && (
                        <img
                          src={course.cover_image_url}
                          alt={course.title}
                          className="w-full aspect-video object-cover rounded-xl border border-theme-border"
                        />
                      )}
                      {course.category && (
                        <span className="inline-block ds-meta text-theme-link">
                          {course.category}
                        </span>
                      )}
                      <h3 className="ds-card-title group-hover:text-theme-link transition-colors">
                        {course.title}
                      </h3>
                      {(course.short_description || course.overview) && (
                        <p className="ds-support line-clamp-3">
                          {course.short_description || course.overview}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-theme-divider text-[13px] text-theme-muted">
                      <span>{durationLabel || course.learning_mode || 'Program Details'}</span>
                      {course.price_inr !== null && course.price_inr !== undefined ? (
                        <span className="font-mono tabular-nums font-bold text-theme-heading">
                          ₹{course.price_inr.toLocaleString('en-IN')}
                        </span>
                      ) : (
                        <span className="font-semibold text-theme-link inline-flex items-center gap-1">
                          View Course <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </Container>
        </section>
      )}

      {/* 4. INTERNSHIP PROGRAMS */}
      {internships.length > 0 && (
        <section className="ds-section">
          <Container className="space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="ds-meta font-semibold text-theme-link">
                  Applied Engineering Tracks
                </span>
                <h2 className="ds-h2 mt-1.5">Internship Programs</h2>
              </div>
              <Link
                href="/internships"
                className="text-sm font-semibold text-theme-link hover:underline inline-flex items-center gap-1"
              >
                Explore internships <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {internships.map((prog) => (
                <div key={prog.id} className="ds-card space-y-4">
                  {prog.cover_image_url && (
                    <img
                      src={prog.cover_image_url}
                      alt={prog.title}
                      className="w-full aspect-video object-cover rounded-xl border border-theme-border"
                    />
                  )}
                  <div className="flex flex-wrap gap-2">
                    {(prog.category || prog.domain) && (
                      <span className="px-2.5 py-0.5 rounded-sm text-xs font-mono bg-theme-link/10 text-theme-link border border-theme-link/20">
                        {prog.category || prog.domain}
                      </span>
                    )}
                    {prog.duration && (
                      <span className="px-2.5 py-0.5 rounded-sm text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted">
                        {prog.duration}
                      </span>
                    )}
                    {prog.mode && (
                      <span className="px-2.5 py-0.5 rounded-sm text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted">
                        {prog.mode}
                      </span>
                    )}
                  </div>
                  <h3 className="ds-card-title">{prog.title}</h3>
                  {prog.short_description && (
                    <p className="ds-support">{prog.short_description}</p>
                  )}
                  <div className="pt-2">
                    <Link
                      href="/internships"
                      className="text-sm font-semibold text-theme-link inline-flex items-center gap-1 hover:underline"
                    >
                      View Program &amp; Apply <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* 5. FEATURED PROJECTS */}
      {featuredProjects.length > 0 && (
        <section className="ds-section bg-theme-surface dark:bg-theme-bg-alt">
          <Container className="space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="ds-meta font-semibold text-theme-link">
                  R&amp;D Showcase
                </span>
                <h2 className="ds-h2 mt-1.5">Engineering Projects</h2>
              </div>
              <Link
                href="/projects"
                className="text-sm font-semibold text-theme-link hover:underline inline-flex items-center gap-1"
              >
                All projects <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {featuredProjects.map((proj) => (
                <div key={proj.id} className="ds-card space-y-4">
                  {proj.image_url && (
                    <img
                      src={proj.image_url}
                      alt={proj.title}
                      className="w-full aspect-video object-cover rounded-xl border border-theme-border"
                    />
                  )}
                  {proj.category && (
                    <span className="ds-meta text-theme-link block">{proj.category}</span>
                  )}
                  <h3 className="ds-card-title">{proj.title}</h3>
                  {(proj.problem_statement || proj.description) && (
                    <p className="ds-support">{proj.problem_statement || proj.description}</p>
                  )}
                  {Array.isArray(proj.stack) && proj.stack.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {proj.stack.map((tech) => (
                        <span
                          key={tech}
                          className="px-2.5 py-0.5 rounded-md text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* 6. UPCOMING EVENTS */}
      {events.length > 0 && (
        <section className="ds-section">
          <Container className="space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="ds-meta font-semibold text-theme-link">
                  Workshops &amp; Seminars
                </span>
                <h2 className="ds-h2 mt-1.5">Upcoming Events</h2>
              </div>
              <Link
                href="/events"
                className="text-sm font-semibold text-theme-link hover:underline inline-flex items-center gap-1"
              >
                All events <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {events.map((ev) => (
                <div key={ev.id} className="ds-card space-y-3">
                  {ev.cover_image_url && (
                    <img
                      src={ev.cover_image_url}
                      alt={ev.title}
                      className="w-full aspect-video object-cover rounded-xl border border-theme-border"
                    />
                  )}
                  {ev.event_type && (
                    <span className="ds-meta text-theme-link block">{ev.event_type}</span>
                  )}
                  <h3 className="ds-card-title">{ev.title}</h3>
                  {ev.start_date && (
                    <p className="ds-support inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-theme-link" />
                      {new Date(ev.start_date).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                  )}
                  {ev.venue && (
                    <p className="ds-support flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-theme-link" />
                      {ev.venue}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* 7. TESTIMONIALS & PARTNERS */}
      {testimonials.length > 0 && (
        <section className="ds-section bg-theme-surface dark:bg-theme-bg-alt">
          <Container className="space-y-8">
            <h2 className="ds-h2">Verified Feedback</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {testimonials.map((t) => (
                <div key={t.id} className="ds-card flex flex-col justify-between gap-4">
                  <p className="ds-body">&ldquo;{t.quote}&rdquo;</p>
                  <div className="pt-3 border-t border-theme-divider">
                    <p className="text-sm font-bold text-theme-heading">{t.author_name}</p>
                    {(t.author_title || t.organization) && (
                      <p className="text-xs text-theme-muted mt-0.5">
                        {[t.author_title, t.organization].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {partners.length > 0 && (
        <section className="py-12 border-b border-theme-divider">
          <Container className="space-y-6">
            <span className="block ds-meta">Academic &amp; Industry Partners</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {partners.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-theme-border bg-theme-surface p-4 flex flex-col items-center justify-center text-center gap-2"
                >
                  {p.logo_url && (
                    <img src={p.logo_url} alt={p.name} className="h-10 w-auto object-contain" />
                  )}
                  <span className="text-xs font-semibold text-theme-heading">{p.name}</span>
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* 8. CLOSING CALL TO ACTION */}
      <section className="py-12 sm:py-16 lg:py-24">
        <Container>
          <div className="rounded-xl border border-theme-border bg-theme-surface p-6 sm:p-10 lg:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
            <div className="max-w-xl space-y-3">
              <div className="inline-flex items-center gap-2 ds-meta text-theme-link">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {siteConfig.name} · {siteConfig.contact.address}
                </span>
              </div>
              <h2 className="ds-h2">
                {hasAnyCatalogContent
                  ? 'Collaborate with HydroSync Innovations'
                  : 'Discuss Prototyping, Courses, or Academic Labs'}
              </h2>
              <p className="ds-body text-theme-muted">
                Reach out for custom R&amp;D prototyping, academic workshops, or training enquiries directly with our engineering team.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link href="/contact">
                <Button variant="primary" size="lg" className="gap-2">
                  <span>Get in Touch</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/about">
                <Button variant="ghost" size="lg">
                  About Us
                </Button>
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
