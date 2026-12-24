import type { Metadata } from 'next';
import { PageHero } from '@/components/shared/page-hero';
import { Container } from '@/components/ui/container';
import { GalleryGrid } from '@/components/public/gallery-grid';
import { getPageContentMap, getPublishedGalleryItems } from '@/lib/supabase/services/catalog';

export const metadata: Metadata = {
  title: 'Gallery',
  description:
    'Published photographs and media from workshops, laboratories, and events at HydroSync Innovations LLP.',
};

export const dynamic = 'force-dynamic';

export default async function GalleryPage() {
  const [pageMap, items] = await Promise.all([
    getPageContentMap('gallery'),
    getPublishedGalleryItems(),
  ]);

  const hero = pageMap['hero'];

  return (
    <div>
      <PageHero
        eyebrow="Media Archive"
        title={hero?.title || 'Gallery'}
        subtitle={
          hero?.subtitle ||
          'Approved photographs and visual highlights from HydroSync laboratories and workshops.'
        }
        breadcrumbs={[{ label: 'Gallery' }]}
      />

      <section className="py-14 sm:py-16 lg:py-24">
        <Container>
          <GalleryGrid items={items} />
        </Container>
      </section>
    </div>
  );
}
