import { BadgeCheck, MapPin } from 'lucide-react';
import { ListingRow, RankScroll } from '@/components/search/result-card';
import { ASK_FEES, duration, label, tuition, ugx } from '@/lib/format';

/**
 * "Similar …" lists on profile pages: the same row card as the search results (logo, name, rating, chips, price,
 * View / Compare / Shortlist), without a rank number.
 */

export function SchoolMiniCard({
  s,
}: {
  s: {
    id: string;
    slug: string;
    name: string;
    rating: number;
    reviewCount: number;
    feesFrom: number | null;
    levels: string[];
    boardingType?: string;
    district: string;
    imageUrl: string | null;
    logoUrl?: string | null;
    featured?: boolean;
    verified?: boolean;
  };
}) {
  return (
    <RankScroll>
      <ListingRow
        item={s}
        rank={null}
        numbered={false}
        d={{
          href: `/schools/${s.slug}`,
          kindLabel: 'School',
          verified: s.verified,
          subtitle: (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {s.district}
            </span>
          ),
          chips: [...s.levels.map((l) => label(l)), s.boardingType && label(s.boardingType)],
          priceLabel: s.feesFrom === null ? 'Fees' : 'Fees from',
          price: s.feesFrom === null ? ASK_FEES : ugx(s.feesFrom),
          priceUnit: s.feesFrom === null ? undefined : '/ term',
          shortlist: 'SCHOOL',
          compare: 'schools',
        }}
      />
    </RankScroll>
  );
}

export function ProgrammeMiniCard({
  p,
}: {
  p: {
    id: string;
    slug: string;
    name: string;
    awardLevel: string;
    tuitionPerSemesterUGX: number;
    durationMonths: number;
    duration?: string | null;
    studyModes: string[];
    institutionName: string;
    district: string;
  };
}) {
  return (
    <RankScroll>
      <ListingRow
        item={{ id: p.id, name: p.name, imageUrl: null, rating: 0, reviewCount: 0 }}
        rank={null}
        numbered={false}
        d={{
          href: `/programmes/${p.slug}`,
          kindLabel: 'Programme',
          subtitle: (
            <span className="inline-flex items-center gap-1">
              <BadgeCheck className="size-3.5 text-ok" aria-hidden />
              {p.institutionName} · {p.district}
            </span>
          ),
          chips: [
            label(p.awardLevel),
            duration(p.durationMonths, p.duration),
            ...p.studyModes.map((m) => label(m)),
          ],
          priceLabel: 'Tuition',
          price: tuition(p.tuitionPerSemesterUGX),
          priceUnit: p.tuitionPerSemesterUGX ? '/ semester' : undefined,
          shortlist: 'PROGRAMME',
          compare: 'programmes',
        }}
      />
    </RankScroll>
  );
}

export function MaterialMiniCard({
  m,
}: {
  m: {
    id: string;
    slug: string;
    title: string;
    priceUGX: number;
    type: string;
    level: string;
    classLabel: string | null;
    avgRating: number;
    reviewCount: number;
    coverUrl: string | null;
  };
}) {
  return (
    <RankScroll>
      <ListingRow
        item={{
          id: m.id,
          name: m.title,
          imageUrl: m.coverUrl,
          rating: m.avgRating,
          reviewCount: m.reviewCount,
        }}
        rank={null}
        numbered={false}
        d={{
          href: `/materials/${m.slug}`,
          kindLabel: 'Material',
          subtitle: <span>{label(m.type)}</span>,
          chips: [label(m.type), label(m.level), m.classLabel],
          priceLabel: 'Price',
          price: m.priceUGX === 0 ? <span className="text-ok">Free</span> : ugx(m.priceUGX),
          shortlist: 'MATERIAL',
          compare: 'materials',
        }}
      />
    </RankScroll>
  );
}
