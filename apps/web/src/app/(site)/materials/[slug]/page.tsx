import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FileText, PlayCircle, UserRound } from 'lucide-react';
import { CompareButton } from '@/components/listing/compare-button';
import { JsonLd } from '@/components/listing/json-ld';
import { MaterialMiniCard } from '@/components/listing/mini-cards';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { TrackView } from '@/components/listing/track-view';
import { MaterialActions } from '@/components/material/material-actions';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody } from '@/components/ui/card';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { Stars } from '@/components/ui/stars';
import { label, ugx } from '@/lib/format';
import { serverApi } from '@/lib/server-api';

export const dynamic = 'force-dynamic'; // "in my library" depends on the visitor

interface Material {
  id: string;
  slug: string;
  title: string;
  type: string;
  level: string;
  classLabel: string | null;
  subject: { name: string; slug: string };
  curriculum: string;
  year: number | null;
  description: string | null;
  priceUGX: number;
  pages: number | null;
  videoDurationSec: number | null;
  status: string;
  coverUrl: string | null;
  previewUrl: string | null;
  avgRating: number;
  reviewCount: number;
  salesCount: number;
  downloadCount: number;
  inLibrary: boolean;
  provider: {
    id: string;
    displayName: string;
    type: string;
    bio: string | null;
    materials: number;
    avgRating: number;
  };
  more: {
    slug: string;
    title: string;
    priceUGX: number;
    type: string;
    avgRating: number;
    coverUrl: string | null;
  }[];
  reviews: ReviewsData;
}
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const m = await serverApi<Material>(`/materials/${slug}`, { revalidate: 300 });
  if (!m) return { title: 'Not found' };
  return {
    title: `${m.title} — ${m.priceUGX ? ugx(m.priceUGX) : 'Free'}`,
    description: `${label(m.type)} for ${label(m.level)} ${m.subject.name}${m.classLabel ? ` (${m.classLabel})` : ''} by ${m.provider.displayName}.`,
    alternates: { canonical: `/materials/${slug}` },
  };
}

export default async function MaterialPage({ params }: Props) {
  const { slug } = await params;
  const m = await serverApi<Material>(`/materials/${slug}`, { auth: true });
  if (!m) notFound();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const levelSlug = m.level.toLowerCase().replace('_', '-');
  return (
    <div className="container-page py-6">
      <TrackView targetType="MATERIAL" targetId={m.id} />
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted">
        <Link href="/search?category=materials" className="hover:underline">
          E-Learning
        </Link>{' '}
        /{' '}
        <Link href={`/materials/${levelSlug}/${m.subject.slug}`} className="hover:underline">
          {label(m.level)} {m.subject.name}
        </Link>
      </nav>
      {m.status !== 'PUBLISHED' && (
        <p className="mb-4 rounded-[9px] bg-warn-bg p-3 text-warn">
          Preview — this material is {label(m.status)} and not visible to the public.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <div className="flex flex-col gap-5 sm:flex-row">
            <div className="w-full shrink-0 overflow-hidden rounded-[14px] border border-line sm:w-48">
              <div className="aspect-[3/4]">
                <ImageOrPlaceholder src={m.coverUrl} alt={m.title} />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <Badge tone="blue">{label(m.type)}</Badge>
                <Badge tone="grey">{label(m.level)}</Badge>
                {m.classLabel && <Badge tone="grey">{m.classLabel}</Badge>}
                <Badge tone="grey">{label(m.curriculum)}</Badge>
                {m.year && <Badge tone="grey">{m.year}</Badge>}
              </div>
              <h1 className="text-2xl font-bold md:text-3xl">{m.title}</h1>
              <p className="text-muted">
                {m.subject.name} · by <strong className="text-ink">{m.provider.displayName}</strong>
              </p>
              <Stars value={m.avgRating} count={m.reviewCount} />
              <p className="flex items-center gap-2 text-sm text-muted">
                {m.pages ? (
                  <>
                    <FileText className="size-4" aria-hidden /> {m.pages} pages
                  </>
                ) : null}
                {m.videoDurationSec ? (
                  <>
                    <PlayCircle className="size-4" aria-hidden /> {Math.round(m.videoDurationSec / 60)} min
                  </>
                ) : null}
                <span>· {m.salesCount + m.downloadCount} learners</span>
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <ShortlistButton targetType="MATERIAL" targetId={m.id} />
                <CompareButton id={m.id} name={m.title} category="materials" />
              </div>
            </div>
          </div>
          <Card>
            <CardBody>
              <h2 className="text-xl font-bold">About this material</h2>
              <p className="mt-2 whitespace-pre-line">{m.description}</p>
              {m.previewUrl && (
                <a
                  href={m.previewUrl}
                  target="_blank"
                  rel="noopener"
                  className="mt-3 inline-block font-semibold text-navy underline"
                >
                  Open free preview (first pages)
                </a>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h2 className="text-xl font-bold">About the provider</h2>
              <p className="mt-2 flex items-center gap-2 font-semibold">
                <UserRound className="size-5 text-muted" aria-hidden /> {m.provider.displayName}{' '}
                <Badge tone="grey">{label(m.provider.type)}</Badge>
              </p>
              {m.provider.bio && <p className="mt-2 text-muted">{m.provider.bio}</p>}
              <p className="mt-2 text-sm text-muted">
                {m.provider.materials} materials · average rating {m.provider.avgRating.toFixed(1)}
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h2 className="mb-4 text-xl font-bold">Reviews</h2>
              <Reviews
                data={m.reviews}
                avg={m.avgRating}
                count={m.reviewCount}
                targetType="MATERIAL"
                targetId={m.id}
              />
            </CardBody>
          </Card>
          {m.more.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-bold">More from {m.provider.displayName}</h2>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                {m.more.map((x) => (
                  <MaterialMiniCard key={x.slug} m={x} />
                ))}
              </div>
            </section>
          )}
        </div>
        <aside>
          <Card className="lg:sticky lg:top-32">
            <CardBody className="space-y-3 p-5">
              <p className="text-3xl font-bold text-orange-text">{m.priceUGX ? ugx(m.priceUGX) : 'Free'}</p>
              <MaterialActions id={m.id} priceUGX={m.priceUGX} inLibrary={m.inLibrary} />
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
                <li>Instant access in My Library</li>
                <li>Read online or download (PDF)</li>
                <li>Checked by our team before publishing</li>
              </ul>
            </CardBody>
          </Card>
        </aside>
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': m.type === 'EBOOK' ? 'Book' : 'LearningResource',
          name: m.title,
          url: `${site}/materials/${m.slug}`,
          educationalLevel: label(m.level),
          about: m.subject.name,
          author: { '@type': 'Person', name: m.provider.displayName },
          offers: { '@type': 'Offer', price: m.priceUGX, priceCurrency: 'UGX' },
          aggregateRating: m.reviewCount
            ? { '@type': 'AggregateRating', ratingValue: m.avgRating.toFixed(1), reviewCount: m.reviewCount }
            : undefined,
        }}
      />
    </div>
  );
}
