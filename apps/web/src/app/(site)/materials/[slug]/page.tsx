import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BookOpen,
  CalendarDays,
  Clock,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Library,
  School,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { BackButton } from '@/components/listing/back-button';
import { FactRow, ListingColumns, ListingHead, Part } from '@/components/listing/listing-layout';
import { CompareButton } from '@/components/listing/compare-button';
import { JsonLd } from '@/components/listing/json-ld';
import { MaterialMiniCard } from '@/components/listing/mini-cards';
import { GoodToKnow, ProfilePage, anchorScroll, profileAction } from '@/components/listing/profile-parts';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { ShareButton } from '@/components/listing/share-button';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { TrackView } from '@/components/listing/track-view';
import { MaterialActions } from '@/components/material/material-actions';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Stars } from '@/components/ui/stars';
import { EMPTY, label, ugx } from '@/lib/format';
import { shareCard } from '@/lib/seo';
import { serverApi } from '@/lib/server-api';
import { cn } from '@/lib/utils';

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
  hasFile: boolean;
  provider: {
    id: string;
    displayName: string;
    type: string;
    bio: string | null;
    materials: number;
    avgRating: number;
  };
  more: React.ComponentProps<typeof MaterialMiniCard>['m'][];
  reviews: ReviewsData;
}
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const m = await serverApi<Material>(`/materials/${slug}`, { revalidate: 300 });
  if (!m) return { title: 'Not found' };
  const desc = `${label(m.type)} for ${label(m.level)} ${m.subject.name}${m.classLabel ? ` (${m.classLabel})` : ''} by ${m.provider.displayName}.`;
  return {
    title: `${m.title} (${m.priceUGX ? ugx(m.priceUGX) : 'Free'})`,
    description: desc,
    openGraph: shareCard(m.title, desc, m.coverUrl),
    alternates: { canonical: `/materials/${slug}` },
  };
}

export default async function MaterialPage({ params }: Props) {
  const { slug } = await params;
  const m = await serverApi<Material>(`/materials/${slug}`, { auth: true });
  if (!m) notFound();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';
  const levelSlug = m.level.toLowerCase().replace('_', '-');
  const length = m.pages
    ? `${m.pages} pages`
    : m.videoDurationSec
      ? `${Math.round(m.videoDurationSec / 60)} min`
      : EMPTY;
  const learners = (m.salesCount + m.downloadCount).toLocaleString();
  const price = m.priceUGX ? ugx(m.priceUGX) : 'Free';
  // Same layout as the school page (owner, 2026-12-12): back button; a main panel with the cover, title and price,
  // key facts, what's inside, more facts, the provider and reviews; the buy card on the right.
  return (
    <ProfilePage narrow>
      <TrackView targetType="MATERIAL" targetId={m.id} />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <BackButton fallback="/materials" label="Back to e-learning" />
        <nav aria-label="Breadcrumb" className="text-sm font-medium text-muted">
          <Link href="/materials" className="hover:text-navy hover:underline">
            E-Learning
          </Link>{' '}
          /{' '}
          <Link
            href={`/materials/${levelSlug}/${m.subject.slug}`}
            className="hover:text-navy hover:underline"
          >
            {label(m.level)} {m.subject.name}
          </Link>
        </nav>
      </div>
      {m.status !== 'PUBLISHED' && (
        <div className="mt-3 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn" role="status">
          Preview: this material is {label(m.status).toLowerCase()} and not visible to the public.
        </div>
      )}

      <ListingColumns
        main={
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="h-[180px] w-[136px] shrink-0 overflow-hidden rounded-[12px] border border-line bg-page">
                {m.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- cover from storage, already sized
                  <img src={m.coverUrl} alt={`Cover of ${m.title}`} className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full place-items-center text-muted">
                    <BookOpen className="size-10" aria-hidden />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <ListingHead
                  badges={
                    <>
                      <Badge tone="blue">{label(m.type)}</Badge>
                      {m.year && <Badge tone="grey">{m.year}</Badge>}
                      {m.inLibrary && <Badge tone="green">In your library</Badge>}
                    </>
                  }
                  title={m.title}
                  place={`by ${m.provider.displayName} · ${m.subject.name}`}
                  placeIcon={UserRound}
                  price={price}
                  priceNote={m.priceUGX ? 'one-time price' : 'free download'}
                  actions={
                    <>
                      <ShortlistButton
                        targetType="MATERIAL"
                        targetId={m.id}
                        size="md"
                        className={profileAction}
                      />
                      <CompareButton
                        id={m.id}
                        name={m.title}
                        category="materials"
                        size="md"
                        className={profileAction}
                      />
                      <ShareButton title={m.title} path={`/materials/${slug}`} className={profileAction} />
                    </>
                  }
                  meta={
                    <>
                      <Stars value={m.avgRating} count={m.reviewCount} />
                      {m.previewUrl && (
                        <a
                          href={m.previewUrl}
                          target="_blank"
                          rel="noopener"
                          className="inline-flex min-h-11 items-center gap-1.5 text-[16px] font-bold text-navy underline"
                        >
                          <ExternalLink className="size-4" aria-hidden /> Look inside first
                        </a>
                      )}
                    </>
                  }
                />
              </div>
            </div>

            <FactRow
              className="mt-4"
              facts={[
                { label: 'Level', value: label(m.level), icon: GraduationCap },
                { label: 'Class', value: m.classLabel ?? EMPTY, icon: School },
                { label: 'Curriculum', value: label(m.curriculum), icon: BookOpen },
                { label: 'Length', value: length, icon: m.videoDurationSec ? Clock : FileText },
              ]}
            />

            <Part id="about" title="What's inside">
              <p className="leading-relaxed whitespace-pre-line text-ink/90">
                {m.description ?? `${label(m.type)} for ${label(m.level)} ${m.subject.name}.`}
              </p>
            </Part>

            <FactRow
              className="mt-5"
              facts={[
                { label: 'Type', value: label(m.type), icon: FileText },
                { label: 'Subject', value: m.subject.name, icon: Library },
                { label: 'Year', value: m.year ? String(m.year) : EMPTY, icon: CalendarDays },
                { label: 'Learners', value: learners, icon: Users },
              ]}
            />

            <Part id="provider" title="About the provider">
              <div className="rounded-[12px] border border-line bg-white p-3">
                <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
                  {m.provider.displayName} <Badge tone="grey">{label(m.provider.type)}</Badge>
                </p>
                {m.provider.bio && <p className="mt-2 leading-relaxed text-muted">{m.provider.bio}</p>}
                <p className="mt-3 flex flex-wrap gap-3 text-sm text-ink/80">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="size-4 text-orange" aria-hidden /> {m.provider.materials} materials
                  </span>
                </p>
              </div>
            </Part>

            <Part id="reviews" title="Reviews">
              <Reviews
                data={m.reviews}
                avg={m.avgRating}
                count={m.reviewCount}
                targetType="MATERIAL"
                targetId={m.id}
              />
            </Part>
          </>
        }
        aside={
          <div id="buy" className={cn(anchorScroll, 'space-y-3')}>
            <div className="space-y-3 rounded-[14px] border border-line bg-white p-4">
              <p className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
                {m.priceUGX ? 'One-time price' : 'Free download'}
              </p>
              <p className="text-[31px] leading-none font-[800] text-ink tabular-nums">{price}</p>
              <MaterialActions
                id={m.id}
                title={m.title}
                note={`${label(m.type)} · by ${m.provider.displayName}`}
                priceUGX={m.priceUGX}
                inLibrary={m.inLibrary}
                hasFile={m.hasFile}
              />
              {m.previewUrl && (
                <a
                  href={m.previewUrl}
                  target="_blank"
                  rel="noopener"
                  className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}
                >
                  <ExternalLink className="size-4" aria-hidden /> Preview
                </a>
              )}
            </div>
            <GoodToKnow
              items={[
                { icon: BookOpen, tone: 'text-info', text: 'Instant access in My Library.' },
                { icon: Download, tone: 'text-muted', text: 'Read online or download (PDF).' },
                { icon: ShieldCheck, tone: 'text-ok', text: 'Checked by our team before publishing.' },
              ]}
            />
          </div>
        }
      />

      {m.more.length > 0 && (
        <section aria-labelledby="more-title" className="mt-8">
          <h2 id="more-title" className="mb-3 text-[19px] font-extrabold text-ink">
            More from {m.provider.displayName}
          </h2>
          <div className="space-y-3">
            {m.more.map((x) => (
              <MaterialMiniCard key={x.slug} m={x} />
            ))}
          </div>
        </section>
      )}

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
    </ProfilePage>
  );
}
