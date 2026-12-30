import Link from 'next/link';
import type { ReactNode } from 'react';
import { MapPin } from 'lucide-react';
import { DISTRICTS, areaKey, areasNear, type AreaCount } from '@edu/shared';
import { searchHref } from '@/lib/search-url';
import { cn } from '@/lib/utils';

const KM = ['1', '2', '5', '10'];
/** Areas shown at once; "All areas" opens the rest. */
const FIRST = 10;
const CLOSE_BY = 8;

/**
 * Getting to the exact place in one tap (owner, 2026-12-30): in a district its areas with their number of schools
 * ("Ntinda 24"); in an area, or near me, how far to look and the areas close by.
 */
export function AreaBar({
  params,
  areas,
}: {
  params: Record<string, string | undefined>;
  areas: AreaCount[];
}) {
  const link = (patch: Record<string, string | undefined>) =>
    searchHref({ ...params, ...patch, page: undefined });
  const to = (a: AreaCount) =>
    link({
      district: undefined,
      where: a.name.toLowerCase(),
      lat: String(a.lat),
      lng: String(a.lng),
      radiusKm: String(a.radiusKm),
      sort: 'distance',
    });
  const button = (a: AreaCount) => (
    <Pill key={a.name} href={to(a)}>
      {a.name}
      <span className="font-normal text-muted tabular-nums">{a.schools.toLocaleString()}</span>
    </Pill>
  );
  const some = areas.filter((a) => a.schools > 0);

  if (params.lat && params.lng) {
    const name = params.where?.replace(/\b\w/g, (c) => c.toUpperCase());
    const at = { lat: Number(params.lat), lng: Number(params.lng) };
    const near = areasNear(at)
      .filter((a) => areaKey(a.name) !== areaKey(params.where ?? ''))
      .flatMap((a) => some.find((s) => s.name === a.name) ?? [])
      .slice(0, CLOSE_BY);
    const now = params.radiusKm ?? '3';
    const steps = [...new Set([...KM, now])].sort((a, b) => Number(a) - Number(b));
    return (
      <Box>
        <Line title={`How far from ${name ?? 'you'}?`}>
          {steps.map((km) => (
            <Pill key={km} href={link({ radiusKm: km })} on={km === now}>
              {km} km
            </Pill>
          ))}
        </Line>
        {near.length > 0 && <Line title="Close by">{near.map(button)}</Line>}
      </Box>
    );
  }

  const here = some.filter((a) => a.district === params.district);
  if (!here.length) return null;
  const most = [...here].sort((a, b) => b.schools - a.schools);
  return (
    <Box>
      <Line title={`Where in ${DISTRICTS.find((d) => d.slug === params.district)?.name}?`}>
        {most.slice(0, FIRST).map(button)}
      </Line>
      {here.length > FIRST && (
        <details className="group">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-[15px] font-semibold text-navy underline underline-offset-4 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">All {here.length} areas, A to Z</span>
            <span className="hidden group-open:inline">Fewer areas</span>
          </summary>
          <div className="flex flex-wrap gap-2 pt-1">
            {[...here].sort((a, b) => a.name.localeCompare(b.name)).map(button)}
          </div>
        </details>
      )}
    </Box>
  );
}

function Box({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-2.5 rounded-[14px] border border-line bg-white p-3.5" data-testid="area-bar">
      {children}
    </div>
  );
}

/** A question and its buttons: one row that scrolls on phones, wrapped on wider screens. */
function Line({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <p className="flex items-center gap-1.5 text-[15px] font-semibold text-ink">
        <MapPin className="size-4 shrink-0 text-orange-text" aria-hidden />
        {title}
      </p>
      <div className="-mx-3.5 mt-2 flex gap-2 overflow-x-auto px-3.5 pb-0.5 [scrollbar-width:none] md:flex-wrap">
        {children}
      </div>
    </div>
  );
}

function Pill({ href, on = false, children }: { href: string; on?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      aria-current={on ? 'true' : undefined}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 px-4 text-[15px] font-semibold whitespace-nowrap',
        on
          ? 'border-navy bg-navy text-white'
          : 'border-navy/35 bg-white text-navy hover:border-navy hover:bg-[#e6f4e9]',
      )}
    >
      {children}
    </Link>
  );
}
