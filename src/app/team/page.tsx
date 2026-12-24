import type { Metadata } from 'next';
import { Linkedin, Mail, Phone, Calendar, MapPin } from 'lucide-react';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { sanitizeTeamVisibility } from '@/lib/cms/validators';
import { getPageContentMap, getActiveTeamMembers } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Engineering Team',
  description:
    'Published leadership and engineering team profiles at HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function TeamPage() {
  const [pageMap, teamRes] = await Promise.all([
    getPageContentMap('team'),
    getActiveTeamMembers(),
  ]);

  const hero = pageMap['hero'];
  const members = teamRes.data || [];

  return (
    <div>
      <PageHero
        eyebrow="Leadership & Specialists"
        title={hero?.title || 'Engineering Team'}
        subtitle={
          hero?.subtitle ||
          'Verified leadership, instructors, and embedded systems engineers at HydroSync Innovations LLP.'
        }
        breadcrumbs={[{ label: 'Team' }]}
      />

      <section className="py-12 sm:py-16 lg:py-24">
        <Container>
          {members.length === 0 ? (
            <ContentEmptyState
              eyebrow="Team Directory"
              title="Published Team Profiles Will Appear Here"
              description="Approved team profiles and biographies will appear here once published."
              ctaLabel="Contact Our Team"
              ctaHref="/contact"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {members.map((m) => {
                const vis = sanitizeTeamVisibility(m.field_visibility);
                const skills = vis.show_skills && Array.isArray(m.skills) ? m.skills.filter(Boolean) : [];
                const showAvatar = vis.show_avatar && Boolean(m.avatar_url);
                const showRole = vis.show_role && Boolean(m.role);
                const showDept = vis.show_department && Boolean(m.department);
                const showBio = vis.show_bio && Boolean(m.bio);
                const showEmail = vis.show_email && Boolean(m.email);
                const showPhone = vis.show_phone && Boolean(m.phone);
                const showLinkedin = vis.show_linkedin && Boolean(m.linkedin_url);
                const showJoining = vis.show_joining_date && Boolean(m.joining_date);
                const showAddress = vis.show_address && Boolean(m.address);

                const hasFooterLinks = showEmail || showPhone || showLinkedin || showJoining || showAddress;

                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-theme-border bg-theme-surface p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center gap-4">
                        {showAvatar && (
                          <img
                            src={m.avatar_url!}
                            alt={m.full_name}
                            className="h-16 w-16 rounded-full object-cover border border-theme-border shrink-0"
                          />
                        )}
                        <div>
                          <h2 className="text-lg font-bold font-heading text-theme-heading">
                            {m.full_name}
                          </h2>
                          {showRole && (
                            <p className="text-xs font-mono text-theme-link">{m.role}</p>
                          )}
                          {showDept && (
                            <p className="text-xs text-theme-muted">{m.department}</p>
                          )}
                        </div>
                      </div>

                      {showBio && (
                        <p className="text-sm text-theme-muted leading-relaxed">{m.bio}</p>
                      )}

                      {skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {skills.map((sk, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded text-[11px] font-mono bg-theme-bg border border-theme-border text-theme-muted"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {hasFooterLinks && (
                      <div className="pt-3 border-t border-theme-divider space-y-2 text-xs text-theme-muted">
                        {showEmail && (
                          <a
                            href={`mailto:${m.email}`}
                            className="flex items-center gap-1.5 text-theme-link hover:underline"
                          >
                            <Mail className="h-3.5 w-3.5 shrink-0" />
                            <span>{m.email}</span>
                          </a>
                        )}
                        {showPhone && (
                          <a
                            href={`tel:${m.phone}`}
                            className="flex items-center gap-1.5 text-theme-heading hover:text-theme-link"
                          >
                            <Phone className="h-3.5 w-3.5 shrink-0 text-theme-link" />
                            <span>{m.phone}</span>
                          </a>
                        )}
                        {showAddress && (
                          <p className="flex items-start gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-theme-link mt-0.5" />
                            <span>{m.address}</span>
                          </p>
                        )}
                        {showJoining && (
                          <p className="flex items-center gap-1.5 font-mono text-[11px]">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-theme-link" />
                            <span>
                              Joined{' '}
                              {new Date(m.joining_date!).toLocaleDateString('en-IN', {
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </p>
                        )}
                        {showLinkedin && (
                          <a
                            href={m.linkedin_url!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-medium text-theme-link hover:underline pt-1"
                          >
                            <Linkedin className="h-3.5 w-3.5" />
                            <span>LinkedIn Profile</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
