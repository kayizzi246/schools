import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { Stars } from '@/components/ui/stars';
import { duration, label, labels, ugx } from '@/lib/format';

export function SchoolMiniCard({
  s,
}: {
  s: {
    slug: string;
    name: string;
    rating: number;
    reviewCount: number;
    feesFrom: number | null;
    levels: string[];
    boardingType?: string;
    district: string;
    imageUrl: string | null;
    featured?: boolean;
  };
}) {
  return (
    <Link href={`/schools/${s.slug}`} className="group block">
      <Card className="h-full overflow-hidden transition-shadow group-hover:shadow-md">
        <div className="h-36">
          <ImageOrPlaceholder src={s.imageUrl} alt={s.name} />
        </div>
        <div className="space-y-1 p-4">
          {s.featured && <Badge tone="amber">Featured</Badge>}
          <h3 className="leading-snug font-bold group-hover:underline">{s.name}</h3>
          <p className="text-sm text-muted">
            {s.district} · {labels(s.levels)}
          </p>
          <p className="text-sm">
            From <strong className="text-orange-text">{ugx(s.feesFrom)}</strong> / term
          </p>
          <Stars value={s.rating} count={s.reviewCount} />
        </div>
      </Card>
    </Link>
  );
}

export function ProgrammeMiniCard({
  p,
}: {
  p: {
    slug: string;
    name: string;
    awardLevel: string;
    tuitionPerSemesterUGX: number;
    durationMonths: number;
    institutionName: string;
  };
}) {
  return (
    <Link href={`/programmes/${p.slug}`} className="group block">
      <Card className="h-full p-4 transition-shadow group-hover:shadow-md">
        <Badge tone="blue">{label(p.awardLevel)}</Badge>
        <h3 className="mt-2 leading-snug font-bold group-hover:underline">{p.name}</h3>
        <p className="text-sm text-muted">{p.institutionName}</p>
        <p className="mt-1 text-sm">
          <strong className="text-orange-text">{ugx(p.tuitionPerSemesterUGX)}</strong> / semester ·{' '}
          {duration(p.durationMonths)}
        </p>
      </Card>
    </Link>
  );
}

export function MaterialMiniCard({
  m,
}: {
  m: {
    slug: string;
    title: string;
    priceUGX: number;
    type: string;
    avgRating: number;
    subject?: string;
    coverUrl: string | null;
  };
}) {
  return (
    <Link href={`/materials/${m.slug}`} className="group block">
      <Card className="h-full p-4 transition-shadow group-hover:shadow-md">
        <Badge tone="purple">{label(m.type)}</Badge>
        <h3 className="mt-2 leading-snug font-bold group-hover:underline">{m.title}</h3>
        {m.subject && <p className="text-sm text-muted">{m.subject}</p>}
        <p className="mt-1 text-sm font-bold">
          {m.priceUGX === 0 ? (
            <span className="text-ok">Free</span>
          ) : (
            <span className="text-orange-text">{ugx(m.priceUGX)}</span>
          )}
        </p>
      </Card>
    </Link>
  );
}
