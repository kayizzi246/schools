'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, BadgeCheck, MapPin, Star } from 'lucide-react';
import type { SearchResult } from '@edu/shared';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { label, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface RankedTab {
  key: 'schools' | 'institutions' | 'materials';
  label: string;
  title: string;
  results: SearchResult[];
  href: string;
}

/** What one grid card shows for each kind of result. */
function view(r: SearchResult): {
  href: string;
  sub: string;
  price: string;
  per?: string;
  verified: boolean;
} {
  switch (r.kind) {
    case 'school':
      return {
        href: `/schools/${r.slug}`,
        sub: r.district,
        price: r.feesFrom ? `From ${ugx(r.feesFrom)}` : 'Fees on request',
        per: r.feesFrom ? '/ term' : undefined,
        verified: r.verified,
      };
    case 'programme':
      return {
        href: `/programmes/${r.slug}`,
        sub: `${r.institutionName} · ${label(r.awardLevel)}`,
        price: ugx(r.tuitionPerSemester),
        per: '/ semester',
        verified: true,
      };
    case 'institution':
      return {
        href: `/institutions/${r.slug}`,
        sub: `${label(r.type)} · ${r.district}`,
        price: r.tuitionFrom ? `From ${ugx(r.tuitionFrom)}` : 'Fees on request',
        per: r.tuitionFrom ? '/ semester' : undefined,
        verified: r.accredited,
      };
    case 'material':
      return {
        href: `/materials/${r.slug}`,
        sub: `${label(r.type)} · ${r.subject}`,
        price: r.priceUGX > 0 ? ugx(r.priceUGX) : 'Free',
        verified: true,
      };
  }
}

const MEDAL = ['bg-[#f5c542] text-[#4a3000]', 'bg-[#cfd6e0] text-[#28323f]', 'bg-[#e3a675] text-[#3d1f08]'];

function RankedCard({ r, rank }: { r: SearchResult; rank: number }) {
  const v = view(r);
  return (
    <Link
      href={v.href}
      className="group flex h-full flex-col overflow-hidden rounded-[14px] border border-line bg-white transition-colors hover:border-navy/30"
    >
      <span className="relative block aspect-[16/9] overflow-hidden bg-page">
        <ImageOrPlaceholder
          src={r.imageUrl}
          alt=""
          className="text-xl transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
        />
        <span
          className={cn(
            'absolute top-2 left-2 grid size-7 place-items-center rounded-full font-display text-[13px] font-extrabold',
            MEDAL[rank - 1] ?? 'bg-white text-ink',
          )}
        >
          <span className="sr-only">Rank </span>
          {rank}
        </span>
      </span>
      <span className="flex flex-1 flex-col p-3">
        <span className="line-clamp-2 font-display text-[14.5px] leading-snug font-bold text-ink group-hover:text-navy">
          {r.name}
        </span>
        <span className="mt-1 flex items-center gap-1 truncate text-[12px] text-muted">
          {v.verified && <BadgeCheck className="size-3.5 shrink-0 text-ok" aria-label="Verified" />}
          {r.kind === 'school' && <MapPin className="size-3.5 shrink-0" aria-hidden />}
          <span className="truncate">{v.sub}</span>
        </span>
        <span className="mt-auto flex items-end justify-between gap-2 pt-3">
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-bold text-ink">{v.price}</span>
            {v.per && <span className="block text-[11px] text-muted">{v.per}</span>}
          </span>
          {r.reviewCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warn-bg px-2 py-0.5 text-[12px] font-bold text-warn">
              <Star className="size-3.5 fill-current" aria-hidden />
              {r.rating.toFixed(1)}
              <span className="font-medium">({r.reviewCount})</span>
              <span className="sr-only">reviews</span>
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

/**
 * Home page "best-rated" grid. Ranked only by reviews (sort=rating): paid Featured listings are not part
 * of this ranking.
 */
export function TopRanked({ tabs, year }: { tabs: RankedTab[]; year: number }) {
  const shown = tabs.filter((t) => t.results.length > 0);
  const [active, setActive] = useState(shown[0]?.key);
  const tab = shown.find((t) => t.key === active) ?? shown[0];
  if (!tab) return null;
  return (
    <section className="bg-page pt-12 pb-4 md:pt-16" aria-labelledby="top-ranked">
      <div className="container-page">
        <div
          role="tablist"
          aria-label="Ranking category"
          className="mx-auto flex w-fit max-w-full gap-2 overflow-x-auto p-1"
        >
          {shown.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`tr-tab-${t.key}`}
              aria-selected={t.key === tab.key}
              aria-controls="tr-panel"
              onClick={() => setActive(t.key)}
              className={cn(
                'min-h-11 shrink-0 rounded-full px-5 font-display text-[14px] font-bold transition-colors',
                t.key === tab.key
                  ? 'bg-navy text-white'
                  : 'border border-line bg-white text-ink hover:border-navy/30 hover:text-navy',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="mt-8 text-center">
          <h2
            id="top-ranked"
            className="text-[24px] leading-tight font-extrabold tracking-tight text-ink sm:text-[28px] lg:whitespace-nowrap lg:text-[32px]"
          >
            Best-rated {tab.title} of {year}
          </h2>
          <p className="mt-2 text-muted">
            Ranked by parent and student reviews. Every listing is checked by our team before it goes live.
          </p>
        </div>

        <div id="tr-panel" role="tabpanel" aria-labelledby={`tr-tab-${tab.key}`} className="mt-8">
          <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {tab.results.map((r, i) => (
              <li key={r.id}>
                <RankedCard r={r} rank={i + 1} />
              </li>
            ))}
          </ol>
          <div className="pt-6 text-center">
            <Link
              href={tab.href}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orange px-6 text-sm font-bold text-navy hover:bg-orange-hover"
            >
              See all {tab.label.toLowerCase()} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
