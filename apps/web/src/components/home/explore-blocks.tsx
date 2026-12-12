import Link from 'next/link';
import { ArrowRight, ChevronRight, FileText } from 'lucide-react';
import type { InstitutionResult, MaterialResult, SchoolResult } from '@edu/shared';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { coverText } from '@/lib/bursary';
import { label, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Every band and panel: a dark glassy card in the black-and-green home style (owner, 2026-12-12). */
const DARK = 'border border-white/10 bg-[linear-gradient(100deg,#0b1a11_0%,#12361f_55%,#0b1a11_100%)]';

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

/**
 * Under the home hero (owner's reference, 2026-12-12): short coloured bands, one per directory, each with a few real
 * listings: schools and universities as picture cards, bursaries and study materials side by side, then the
 * "for schools" band. Solid colours, small height. Each band also has pill links to its category pages, so it is useful with no listings.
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
    <section aria-label="Explore" className="container-page space-y-3 pt-6 md:pt-8">
      <Band
        tone={DARK}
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
        <PictureCards
          items={schools.slice(0, 3).map((s) => ({
            href: `/schools/${s.slug}`,
            name: s.name,
            imageUrl: s.imageUrl,
            sub: s.feesFrom !== null ? `From ${ugx(s.feesFrom)} / term` : s.district,
          }))}
        />
      </Band>

      <Band
        tone={DARK}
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
        <PictureCards
          items={institutions.slice(0, 3).map((i) => ({
            href: `/institutions/${i.slug}`,
            name: i.name,
            imageUrl: i.imageUrl,
            sub: `${label(i.type)} · ${i.district}`,
          }))}
        />
      </Band>

      <div className="grid gap-3 md:grid-cols-2">
        <Panel
          tone={`${DARK} text-white`}
          title="Bursaries"
          sub="Help with school fees, from verified schools."
          cta="See bursaries"
          href="/bursaries"
        >
          {bursaries.length === 0 && (
            <p className="rounded-[10px] bg-white/[.06] px-3 py-2.5 text-[13.5px] font-medium text-white/85">
              No open bursaries listed right now. See past ones and how to apply.
            </p>
          )}
          {bursaries.length > 0 && (
            <ul className="divide-y divide-line overflow-hidden rounded-[10px] bg-white">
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
        </Panel>

        <Panel
          tone={`${DARK} text-white`}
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
            <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] bg-line">
              {materials.slice(0, 4).map((m) => (
                <li key={m.id} className="bg-white">
                  <Link
                    href={`/materials/${m.slug}`}
                    className="flex h-full items-center gap-2.5 p-2.5 hover:bg-page"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-[8px] bg-[#e3ebf8] text-[#22488f]">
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
        </Panel>
      </div>

      <Band
        tone={DARK}
        title="List your school"
        sub="Free listing for schools, universities and colleges. Parents message you directly."
        cta="List your school"
        href="/register?type=SCHOOL_ADMIN"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <ul className="flex flex-wrap gap-1.5">
            {['Free listing', 'Verified in 2 working days', 'Enquiry inbox', 'Fees and photos'].map((t) => (
              <li
                key={t}
                className="rounded-full bg-white/12 px-3 py-1 text-[12.5px] font-semibold text-white ring-1 ring-white/25"
              >
                {t}
              </li>
            ))}
          </ul>
          <Link
            href="/for-schools"
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[9px] bg-[#fff] px-4 text-[14px] font-bold text-[#0f3f22] hover:bg-white/90"
          >
            How it works <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </Band>
    </section>
  );
}

const ctaBtn =
  'inline-flex min-h-10 w-fit items-center gap-1.5 rounded-full bg-[#fff] px-4 text-[13.5px] font-bold text-[#0f3f22] hover:bg-white/90 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none';

/** A full-width band: title, one line and a button on the left; its listings on the right. */
function Band({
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
        'grid gap-4 rounded-[14px] p-4 text-white md:grid-cols-[280px_minmax(0,1fr)] md:items-center md:p-5 lg:grid-cols-[340px_minmax(0,1fr)]',
        tone,
      )}
    >
      <div>
        <h2 className="text-[20px] leading-tight font-[900] text-inherit">{title}</h2>
        <p className="mt-1 text-[14px] text-white">{sub}</p>
        <Link href={href} className={cn(ctaBtn, 'mt-3')}>
          {cta} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="min-w-0 space-y-3">
        {links && <QuickLinks links={links} />}
        {children}
      </div>
    </div>
  );
}

/** Small pill links to the category pages, on a coloured band. */
function QuickLinks({ links }: { links: [string, string][] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {links.map(([text, to]) => (
        <li key={to}>
          <Link
            href={to}
            className="inline-flex min-h-9 items-center rounded-full px-3.5 text-[13.5px] font-semibold ring-1 bg-white/12 text-white ring-white/30 hover:bg-white/20"
          >
            {text}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A half-width panel: title and button in one row, one line under them, then its list. */
function Panel({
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
    <div className={cn('flex flex-col gap-3 rounded-[14px] p-4 md:p-5', tone)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[20px] leading-tight font-[900] text-inherit">{title}</h2>
          <p className="mt-1 text-[14px]">{sub}</p>
        </div>
        <Link href={href} className={cn(ctaBtn, 'shrink-0')}>
          {cta} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      {links && <QuickLinks links={links} />}
      {children}
    </div>
  );
}

/** Up to three picture cards in a row (they scroll sideways on phones). */
function PictureCards({
  items,
}: {
  items: { href: string; name: string; imageUrl: string | null; sub: string }[];
}) {
  if (!items.length) return null;
  return (
    <ul className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
      {items.map((x) => (
        <li key={x.href} className="w-[200px] shrink-0 snap-start md:w-auto">
          <Link
            href={x.href}
            className="flex h-full items-center gap-2.5 overflow-hidden rounded-[10px] bg-white p-2 text-ink hover:bg-page focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
          >
            <span className="block h-14 w-16 shrink-0 overflow-hidden rounded-[8px] bg-page">
              <ImageOrPlaceholder src={x.imageUrl} alt="" className="text-base text-navy/70" />
            </span>
            <span className="min-w-0">
              <span className="line-clamp-2 text-[13px] leading-snug font-bold">{x.name}</span>
              <span className="mt-0.5 block truncate text-[12px] text-muted">{x.sub}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
