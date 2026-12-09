import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, Download, ExternalLink, FileText, ShieldCheck, Star, UserRound } from 'lucide-react';
import { CompareButton } from '@/components/listing/compare-button';
import { JsonLd } from '@/components/listing/json-ld';
import { MaterialMiniCard } from '@/components/listing/mini-cards';
import {
  GoodToKnow,
  OverviewGrid,
  PriceBox,
  ProfileLogo,
  ProfilePage,
  ProfileTitle,
  RatingBox,
  Section,
  anchorScroll,
  asideSticky,
  profileAction,
  stripClass,
} from '@/components/listing/profile-parts';
import { Reviews, type ReviewsData } from '@/components/listing/reviews';
import { SectionNav, type NavSection } from '@/components/listing/section-nav';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { StickyStrip } from '@/components/listing/sticky-strip';
import { SummaryCard } from '@/components/listing/summary-card';
import { RememberView } from '@/components/listing/remember-view';
import { TrackView } from '@/components/listing/track-view';
import { MaterialActions } from '@/components/material/material-actions';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Stars } from '@/components/ui/stars';
import { EMPTY, label, ugx } from '@/lib/format';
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
    title: `${m.title} (${m.priceUGX ? ugx(m.priceUGX) : 'Free'})`,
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
  const length = m.pages
    ? `${m.pages} pages`
    : m.videoDurationSec
      ? `${Math.round(m.videoDurationSec / 60)} min`
      : EMPTY;
  const learners = (m.salesCount + m.downloadCount).toLocaleString();
  const price = m.priceUGX ? ugx(m.priceUGX) : 'Free';
  const sections: NavSection[] = [
    { id: 'about', label: 'Overview' },
    { id: 'provider', label: 'Provider' },
    { id: 'reviews', label: 'Reviews', count: m.reviewCount },
  ];

  return (
    <ProfilePage>
      <RememberView
        item={{ href: `/materials/${slug}`, name: m.title, kind: 'Material', imageUrl: m.coverUrl }}
      />
      <TrackView targetType="MATERIAL" targetId={m.id} />
      <nav aria-label="Breadcrumb" className="text-sm font-medium text-muted">
        <Link href="/materials" className="hover:text-navy hover:underline">
          E-Learning
        </Link>{' '}
        /{' '}
        <Link href={`/materials/${levelSlug}/${m.subject.slug}`} className="hover:text-navy hover:underline">
          {label(m.level)} {m.subject.name}
        </Link>{' '}
        / <span className="text-ink">{m.title}</span>
      </nav>
      {m.status !== 'PUBLISHED' && (
        <div className="mt-4 rounded-[12px] bg-warn-bg px-4 py-3 text-sm font-medium text-warn" role="status">
          Preview: this material is {label(m.status).toLowerCase()} and not visible to the public.
        </div>
      )}

      {/* ── Profile header: cover, title and key facts; the rating on the right ── */}
      <header className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row">
          <ProfileLogo src={m.coverUrl} fallback={<BookOpen className="size-10" />} tall />
          <ProfileTitle
            title={m.title}
            eyebrow={
              <>
                <Badge tone="blue">{label(m.type)}</Badge>
                {m.year && <Badge tone="grey">{m.year}</Badge>}
              </>
            }
            meta={
              <>
                <span>{m.subject.name}</span>
                <span className="inline-flex items-center gap-1">
                  <UserRound className="size-4 text-orange" aria-hidden /> by{' '}
                  <a href="#provider" className="font-semibold text-navy hover:underline">
                    {m.provider.displayName}
                  </a>
                </span>
              </>
            }
            facts={[
              ['Level', label(m.level)],
              ['Class', m.classLabel ?? EMPTY],
              ['Curriculum', label(m.curriculum)],
              ['Length', length],
              ['Learners', learners],
            ]}
          />
        </div>
        <RatingBox avg={m.avgRating} count={m.reviewCount} breakdown={m.reviews.breakdown} />
      </header>

      {/* ── Highlight strip: price, who made it, and the actions ── */}
      <StickyStrip aria-label="Price and actions" className={stripClass}>
        <PriceBox label="Price" unit={m.priceUGX ? 'one-time' : 'download'} value={price} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-line pb-2">
            <p className="font-display text-[16px] font-bold text-ink">{m.title}</p>
            <Stars value={m.avgRating} count={m.reviewCount} />
          </div>
          <p className="mt-2 flex items-start gap-2 text-[14px] text-ink/80">
            <FileText className="mt-0.5 size-4 shrink-0 text-orange" aria-hidden />
            {label(m.type)} · {length} · {learners} learners
          </p>
        </div>
        <div className="flex flex-wrap gap-2 md:col-span-2 xl:col-span-1 xl:justify-end">
          <a
            href="#buy"
            className={cn(
              buttonVariants({ variant: 'navy' }),
              'h-11 rounded-full px-5 transition-transform duration-200 active:scale-[.97]',
            )}
          >
            <Download className="size-4" aria-hidden />{' '}
            {m.inLibrary ? 'In your library' : m.priceUGX ? 'Buy now' : 'Get it free'}
          </a>
          <ShortlistButton targetType="MATERIAL" targetId={m.id} size="md" className={profileAction} />
          <CompareButton id={m.id} name={m.title} category="materials" size="md" className={profileAction} />
          {m.previewUrl && (
            <a
              href={m.previewUrl}
              target="_blank"
              rel="noopener"
              className={cn(buttonVariants({ variant: 'outline' }), profileAction)}
            >
              <ExternalLink className="size-4" aria-hidden /> Preview
            </a>
          )}
        </div>
      </StickyStrip>

      <SectionNav sections={sections} variant="pills" className="mt-4" />

      <div className="mt-5 border-b border-line pb-3">
        <h2 className="text-[20px] font-extrabold text-ink">{m.title} details</h2>
      </div>

      {/* ── Side list · content · buy box ── */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[190px_minmax(0,1fr)_340px]">
        <SectionNav sections={sections} variant="side" className="hidden xl:block" />

        <div className="min-w-0 space-y-6">
          <div id="about" className={cn(anchorScroll, 'space-y-6')}>
            <SummaryCard
              tag={`${label(m.type)} summary`}
              title="What's inside"
              text={m.description ?? `${label(m.type)} for ${label(m.level)} ${m.subject.name}.`}
            />
            <OverviewGrid
              title="Material overview"
              rows={[
                ['Type', [label(m.type)]],
                ['Subject', [m.subject.name]],
                ['Level', [label(m.level)]],
                ['Class', [m.classLabel ?? EMPTY]],
                ['Curriculum', [label(m.curriculum)]],
                ['Year', [m.year ? String(m.year) : EMPTY]],
              ]}
            />
          </div>

          <Section id="provider" icon={UserRound} title="About the provider" tone="bg-info-bg text-info">
            <div className="rounded-[16px] border border-line bg-white p-4">
              <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
                {m.provider.displayName} <Badge tone="grey">{label(m.provider.type)}</Badge>
              </p>
              {m.provider.bio && <p className="mt-2 leading-relaxed text-muted">{m.provider.bio}</p>}
              <p className="mt-3 flex flex-wrap gap-4 text-sm text-ink/80">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="size-4 text-orange" aria-hidden /> {m.provider.materials} materials
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Star className="size-4 fill-orange text-orange" aria-hidden />{' '}
                  {m.provider.avgRating.toFixed(1)} average rating
                </span>
              </p>
            </div>
          </Section>

          <Section id="reviews" icon={Star} title="Reviews" tone="bg-warn-bg text-warn">
            <Reviews
              data={m.reviews}
              avg={m.avgRating}
              count={m.reviewCount}
              targetType="MATERIAL"
              targetId={m.id}
            />
          </Section>
        </div>

        <aside aria-label="Buy or download" className="space-y-4">
          <div id="buy" className={cn(anchorScroll, asideSticky, 'space-y-4')}>
            <div className="space-y-3 rounded-[22px] border border-line bg-white p-5">
              <p className="text-[13px] font-semibold text-muted">
                {m.priceUGX ? 'One-time price' : 'Free download'}
              </p>
              <p className="font-display text-[30px] leading-none font-extrabold text-ink tabular-nums">
                {price}
              </p>
              <MaterialActions id={m.id} priceUGX={m.priceUGX} inLibrary={m.inLibrary} />
            </div>
            <GoodToKnow
              items={[
                { icon: BookOpen, tone: 'text-info', text: 'Instant access in My Library.' },
                { icon: Download, tone: 'text-muted', text: 'Read online or download (PDF).' },
                { icon: ShieldCheck, tone: 'text-ok', text: 'Checked by our team before publishing.' },
              ]}
            />
          </div>
        </aside>
      </div>

      {m.more.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-[20px] font-extrabold text-ink">More from {m.provider.displayName}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
