import { BadgeCheck, FileText, MapPin, PlayCircle } from 'lucide-react';
import type {
  InstitutionResult,
  MaterialResult,
  ProgrammeResult,
  SchoolResult,
  SearchResult,
} from '@edu/shared';
import { CompareButton } from '@/components/listing/compare-button';
import { ShortlistButton } from '@/components/listing/shortlist-button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { Stars } from '@/components/ui/stars';
import { duration, label, labels, minutes, ugx } from '@/lib/format';
import { ResultLink } from './result-link';

function Shell({
  result,
  href,
  children,
  image,
}: {
  result: SearchResult;
  href: string;
  children: React.ReactNode;
  image?: string | null;
}) {
  return (
    <Card
      className="grid overflow-hidden sm:grid-cols-[200px_1fr]"
      data-testid="result-card"
      data-featured={result.featured || undefined}
    >
      <ResultLink id={result.id} href={href} className="block h-40 sm:h-full" tabIndex={-1} aria-hidden>
        <ImageOrPlaceholder src={image ?? result.imageUrl} alt={result.name} />
      </ResultLink>
      <div className="flex min-w-0 flex-col gap-2 p-4">{children}</div>
    </Card>
  );
}

function Title({ result, href }: { result: SearchResult; href: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {result.featured && <Badge tone="amber">Featured</Badge>}
      <h3 className="text-lg leading-snug font-bold">
        <ResultLink id={result.id} href={href} className="hover:underline">
          {result.name}
        </ResultLink>
      </h3>
    </div>
  );
}

function SchoolCard({ r }: { r: SchoolResult }) {
  const href = `/schools/${r.slug}`;
  return (
    <Shell result={r} href={href}>
      <Title result={r} href={href} />
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
        <Badge tone="green">
          <BadgeCheck className="size-3.5" aria-hidden /> Verified
        </Badge>
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-3.5" aria-hidden />
          {r.district}
        </span>
        {r.distanceKm !== null && <span>· {r.distanceKm} km away</span>}
      </p>
      <p className="text-sm">
        {[labels(r.levels), label(r.boardingType), label(r.gender), labels(r.curricula)]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span data-testid="fees-from">
          Fees from <strong className="text-orange-text">{ugx(r.feesFrom)}</strong>{' '}
          <span className="text-sm text-muted">/ term</span>
        </span>
        <Stars value={r.rating} count={r.reviewCount} />
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <ShortlistButton targetType="SCHOOL" targetId={r.id} />
        <CompareButton id={r.id} name={r.name} category="schools" />
      </div>
    </Shell>
  );
}

function ProgrammeCard({ r }: { r: ProgrammeResult }) {
  const href = `/programmes/${r.slug}`;
  return (
    <Shell result={r} href={href}>
      <Title result={r} href={href} />
      <p className="text-sm text-muted">
        <a href={`/institutions/${r.institutionSlug}`} className="font-medium text-navy hover:underline">
          {r.institutionName}
        </a>{' '}
        · {r.district}
        {r.distanceKm !== null && ` · ${r.distanceKm} km`}
      </p>
      <p className="flex flex-wrap gap-1.5 text-sm">
        <Badge tone="blue">{label(r.awardLevel)}</Badge>
        <span>{duration(r.durationMonths)}</span>
        <span className="text-muted">·</span>
        <span>{labels(r.studyModes)}</span>
        <span className="text-muted">·</span>
        <span>Intakes: {labels(r.intakes)}</span>
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>
          <strong className="text-orange-text">{ugx(r.tuitionPerSemester)}</strong>{' '}
          <span className="text-sm text-muted">/ semester</span>
        </span>
        <Stars value={r.rating} count={r.reviewCount} />
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <ShortlistButton targetType="PROGRAMME" targetId={r.id} />
        <CompareButton id={r.id} name={r.name} category="programmes" />
      </div>
    </Shell>
  );
}

function InstitutionCard({ r }: { r: InstitutionResult }) {
  const href = `/institutions/${r.slug}`;
  return (
    <Shell result={r} href={href}>
      <Title result={r} href={href} />
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Badge tone="green">
          <BadgeCheck className="size-3.5" aria-hidden /> Verified
        </Badge>
        {r.accredited && <Badge tone="blue">Accredited</Badge>}
        <span>
          {label(r.type)} · {r.district}
        </span>
      </p>
      <p className="text-sm">
        {r.programmeCount} programmes{r.hostels ? ' · Hostels available' : ''}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>
          Tuition from <strong className="text-orange-text">{ugx(r.tuitionFrom)}</strong>{' '}
          <span className="text-sm text-muted">/ semester</span>
        </span>
        <Stars value={r.rating} count={r.reviewCount} />
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <ShortlistButton targetType="INSTITUTION" targetId={r.id} />
        <CompareButton id={r.id} name={r.name} category="institutions" />
      </div>
    </Shell>
  );
}

function MaterialCard({ r }: { r: MaterialResult }) {
  const href = `/materials/${r.slug}`;
  const Icon = r.type === 'VIDEO' || r.type === 'COURSE' ? PlayCircle : FileText;
  return (
    <Shell result={r} href={href}>
      <Title result={r} href={href} />
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <Badge tone="purple">{label(r.type)}</Badge>
        <span className="text-muted">
          {[label(r.level), r.classLabel, r.subject].filter(Boolean).join(' · ')}
        </span>
      </p>
      <p className="flex items-center gap-1 text-sm text-muted">
        <Icon className="size-4" aria-hidden /> {r.pages ? `${r.pages} pages` : minutes(r.videoDurationSec)} ·
        by {r.providerName}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <strong className={r.priceUGX === 0 ? 'text-ok' : 'text-orange-text'}>
          {r.priceUGX === 0 ? 'Free' : ugx(r.priceUGX)}
        </strong>
        <Stars value={r.rating} count={r.reviewCount} />
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <ShortlistButton targetType="MATERIAL" targetId={r.id} />
        <CompareButton id={r.id} name={r.name} category="materials" />
      </div>
    </Shell>
  );
}

export function ResultCard({ result }: { result: SearchResult }) {
  switch (result.kind) {
    case 'school':
      return <SchoolCard r={result} />;
    case 'programme':
      return <ProgrammeCard r={result} />;
    case 'institution':
      return <InstitutionCard r={result} />;
    case 'material':
      return <MaterialCard r={result} />;
  }
}
