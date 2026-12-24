import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { ContactForm } from '@/components/forms/contact-form';
import { Mail, MapPin, Clock, Phone, ExternalLink } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { getPageContentMap, getSiteSettingsMap } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Contact Directory & Enquiries',
  description:
    'Connect with the HydroSync Innovations LLP engineering team and admissions desk.',
};

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const [pageMap, settingsMap] = await Promise.all([
    getPageContentMap('contact'),
    getSiteSettingsMap(),
  ]);

  const hero = pageMap['hero'];
  const contactConfig = settingsMap['contact'] || settingsMap['contact_details'] || {};
  const email = contactConfig.email || siteConfig.contact.email;
  const phone = contactConfig.phone || siteConfig.contact.phone;
  const address = contactConfig.address || siteConfig.contact.address;
  const workingHours =
    contactConfig.workingHours || contactConfig.working_hours || siteConfig.contact.workingHours;
  const mapUrl = contactConfig.google_maps_url || null;

  return (
    <div>
      <PageHero
        eyebrow="Direct Enquiries"
        title={hero?.title || 'Contact Directory'}
        subtitle={
          hero?.subtitle ||
          'Connect with our engineering team for services, courses, internships, or institutional partnerships.'
        }
        breadcrumbs={[{ label: 'Contact' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold font-heading text-theme-heading leading-snug">
                  {siteConfig.name}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-theme-muted leading-relaxed">
                  {hero?.content ||
                    'Submit enquiries regarding custom hardware prototyping, college or school collaborations, or training admissions.'}
                </p>
              </div>

              <div className="space-y-4 pt-4 border-t border-theme-border text-sm">
                {address && (
                  <div className="flex items-start gap-3">
                    <MapPin className="h-5 w-5 shrink-0 text-theme-link mt-0.5" />
                    <div>
                      <span className="font-semibold text-theme-heading block">Location</span>
                      <span className="text-xs text-theme-muted">{address}</span>
                    </div>
                  </div>
                )}

                {email && (
                  <div className="flex items-start gap-3">
                    <Mail className="h-5 w-5 shrink-0 text-theme-link mt-0.5" />
                    <div>
                      <span className="font-semibold text-theme-heading block">Email</span>
                      <a href={`mailto:${email}`} className="text-xs text-theme-link hover:underline">
                        {email}
                      </a>
                    </div>
                  </div>
                )}

                {phone && (
                  <div className="flex items-start gap-3">
                    <Phone className="h-5 w-5 shrink-0 text-theme-link mt-0.5" />
                    <div>
                      <span className="font-semibold text-theme-heading block">Phone</span>
                      <a href={`tel:${String(phone).replace(/\s+/g, '')}`} className="text-xs text-theme-muted hover:underline">
                        {phone}
                      </a>
                    </div>
                  </div>
                )}

                {workingHours && (
                  <div className="flex items-start gap-3">
                    <Clock className="h-5 w-5 shrink-0 text-theme-link mt-0.5" />
                    <div>
                      <span className="font-semibold text-theme-heading block">Working Hours</span>
                      <span className="text-xs text-theme-muted">{workingHours}</span>
                    </div>
                  </div>
                )}

                {mapUrl && (
                  <div className="pt-2">
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-theme-link hover:underline"
                    >
                      Open Location in Maps <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-10 shadow-sm">
                <ContactForm />
              </div>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
