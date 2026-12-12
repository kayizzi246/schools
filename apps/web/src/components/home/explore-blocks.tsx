import Link from 'next/link';
import { ArrowRight, ChevronRight, FileText, HandCoins } from 'lucide-react';
import type { InstitutionResult, MaterialResult, SchoolResult } from '@edu/shared';
import { coverText } from '@/lib/bursary';
import { ListingCarousel } from './listing-carousel';
import { label, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

export type HomeBursary = {
  id: string;
  title: string;
  cover: string;
  percentOff: number | null;
  amountUGX: number | null;
  provider: {
    kind: 'school' | 'institution';
    name: string;
    slug: string;
    district: string;
    logoUrl: string | null;
  } | null;
};

/** Four colours, one per card (owner's reference, 2026-12-12). White text on each is 4.5:1 or better. */
const TONE = {
  green: 'bg-[linear-gradient(135deg,#0f3f22_0%,#1d6b37_100%)]',
  blue: 'bg-[linear-gradient(135deg,#1e3a8a_0%,#2f5fc4_100%)]',
  orange: 'bg-[linear-gradient(135deg,#9a3412_0%,#c2410c_100%)]',
  purple: 'bg-[linear-gradient(135deg,#4b2fa3_0%,#6d3fd1_100%)]',
};

/**
 * Under the home hero (owner's reference, 2026-12-12): four coloured cards, two per row: schools and universities
 * in swipe carousels, bursaries and study materials as short lists. Each card has a title, one line, a white button
 * and pill links to its category pages, so it is useful with no listings.
 */
export function ExploreBlocks({
  schools,
  institutions,
  materials,
  bursaries,
}: {
  schools: SchoolResult[];
  institutions: InstitutionResult[];
  materials: MaterialResult[];
  bursaries: HomeBursary[];
}) {
  return (
    <section
      aria-label="Explore"
      className="container-page grid grid-cols-1 gap-3 pt-6 md:grid-cols-2 md:pt-8"
    >
      <Card
        tone={TONE.green}
        title="Schools"
        sub="Nursery, primary and secondary schools, checked by our team."
        cta="Browse schools"
        href="/schools"
        links={[
          ['Nursery', '/schools/nursery'],
          ['Primary', '/schools/primary'],
          ['Secondary', '/schools/secondary'],
          ['Boarding', '/schools?boarding=BOARDING'],
        ]}
      >
        <ListingCarousel
          label="Schools"
          items={schools.slice(0, 8).map((s) => ({
            href: `/schools/${s.slug}`,
            name: s.name,
            imageUrl: s.imageUrl,
            sub: s.district,
            price: s.feesFrom !== null ? `${ugx(s.feesFrom)} / term` : null,
            rating: s.rating,
            reviewCount: s.reviewCount,
            verified: s.verified,
          }))}
        />
      </Card>

      <Card
        tone={TONE.blue}
        title="Universities & colleges"
        sub="Programmes, tuition and intakes at universities, colleges and institutes."
        cta="Browse universities"
        href="/institutions"
        links={[
          ['Universities', '/universities'],
          ['Colleges', '/colleges'],
          ['Vocational', '/vocational'],
        ]}
      >
        <ListingCarousel
          label="Universities and colleges"
          items={institutions.slice(0, 8).map((i) => ({
            href: `/institutions/${i.slug}`,
            name: i.name,
            imageUrl: i.imageUrl,
            sub: `${label(i.type)} · ${i.district}`,
            price: null,
            rating: i.rating,
            reviewCount: i.reviewCount,
            // Only verified listings appear in public search.
            verified: true,
          }))}
        />
      </Card>

      <Card
        tone={TONE.orange}
        title="Bursaries"
        sub="Help with school fees, from verified schools."
        cta="See bursaries"
        href="/bursaries"
      >
        {bursaries.length === 0 ? (
          <div className="flex flex-1 flex-col justify-center gap-3 rounded-[16px] bg-white/10 p-4 ring-1 ring-white/20 backdrop-blur">
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-white/20">
                <HandCoins className="size-6" aria-hidden />
              </span>
              <p className="text-[14px] leading-snug font-semibold">
                No open bursaries listed right now. Look by level to see past ones and how to apply.
              </p>
            </div>
            <ul className="flex flex-wrap gap-1.5">
              {[
                ['Nursery', 'NURSERY'],
                ['Primary', 'PRIMARY'],
                ['Secondary', 'SECONDARY'],
                ['University', 'TERTIARY'],
              ].map(([text, level]) => (
                <li key={level}>
                  <Link href={`/bursaries?level=${level}`} className={pill}>
                    {text}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[16px] bg-white">
            {bursaries.slice(0, 3).map((b) => {
              const p = b.provider;
              const href = p
                ? `/${p.kind === 'school' ? 'schools' : 'institutions'}/${p.slug}`
                : '/bursaries';
              return (
                <li key={b.id}>
                  <Link href={href} className="flex min-h-14 items-center gap-3 px-3 py-2 hover:bg-page">
                    <span className="size-9 shrink-0 overflow-hidden rounded-[8px] border border-line bg-white">
                      {p?.logoUrl && (
                        // eslint-disable-next-line @next/next/no-img-element -- small logo from storage
                        <img src={p.logoUrl} alt="" className="h-full w-full object-contain p-0.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-bold text-ink">{b.title}</span>
                      <span className="block truncate text-[12.5px] text-muted">
                        {[p?.name, coverText(b)].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card
        tone={TONE.purple}
        title="E-Learning"
        sub="Past papers, notes and video lessons from verified teachers."
        cta="Browse materials"
        href="/materials"
        links={[
          ['Past papers', '/materials/past-papers'],
          ['Notes', '/materials/notes'],
          ['Revision guides', '/materials/revision-guides'],
          ['Videos', '/materials/videos'],
        ]}
      >
        {materials.length > 0 && (
          <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-[16px] bg-line min-[420px]:grid-cols-2">
            {materials.slice(0, 4).map((m) => (
              <li key={m.id} className="bg-white">
                <Link
                  href={`/materials/${m.slug}`}
                  className="flex h-full items-center gap-2.5 p-2.5 hover:bg-page"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-[8px] bg-[#e7e2fb] text-[#4b2fa3]">
                    <FileText className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-bold text-ink">{m.name}</span>
                    <span className="block truncate text-[12px] text-muted">
                      {m.priceUGX === 0 ? 'Free' : ugx(m.priceUGX)} · {label(m.type)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

const pill =
  'inline-flex min-h-9 items-center rounded-full bg-white/15 px-3.5 text-[13px] font-semibold text-white ring-1 ring-white/30 backdrop-blur transition-colors hover:bg-white/25 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none';

/** One coloured card: title, one line and a white button; pill links; then its listings. */
function Card({
  tone,
  title,
  sub,
  cta,
  href,
  links,
  children,
}: {
  tone: string;
  title: string;
  sub: string;
  cta: string;
  href: string;
  links?: [string, string][];
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'relative isolate flex min-w-0 flex-col gap-3 overflow-hidden rounded-[20px] p-4 text-white ring-1 ring-white/10 md:p-5',
        tone,
      )}
    >
      {/* Soft light in the corner and a faint grid of lines: depth without pictures. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-24 -z-10 size-72 rounded-full bg-white/15 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[.07] [background-image:linear-gradient(rgba(255,255,255,1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,1)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(180deg,#000,transparent_70%)]"
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[22px] leading-tight font-[900] tracking-[-0.01em] text-white">{title}</h2>
          <p className="mt-1 text-[14px] text-white/90">{sub}</p>
        </div>
        <Link
          href={href}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-[13.5px] font-bold text-ink hover:bg-white/90 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
        >
          {cta} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      {links && (
        <ul className="flex flex-wrap gap-1.5">
          {links.map(([text, to]) => (
            <li key={to}>
              <Link href={to} className={pill}>
                {text}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}
