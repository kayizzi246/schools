import Link from 'next/link';
import {
  ArrowRight,
  Baby,
  BookOpen,
  Building2,
  CheckCheck,
  GraduationCap,
  HandCoins,
  School,
  type LucideIcon,
} from 'lucide-react';
import type { InstitutionResult, MaterialResult, SchoolResult } from '@edu/shared';
import { coverText } from '@/lib/bursary';
import { label, ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ListingCarousel, type CarouselItem } from './listing-carousel';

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

/** One colour per tile (owner, 2026-12-14: "green is too much"). White text on each is 4.5:1 or better. */
const TONE = {
  blue: 'bg-[linear-gradient(135deg,#1e3a8a_0%,#2f5fc4_100%)]',
  purple: 'bg-[linear-gradient(135deg,#4b2fa3_0%,#6d3fd1_100%)]',
  orange: 'bg-[linear-gradient(135deg,#9a3412_0%,#c2410c_100%)]',
  teal: 'bg-[linear-gradient(135deg,#134e5e_0%,#0e7490_100%)]',
};

/**
 * Under the home hero (owner's grid, 2026-12-14): a heading, then three tiles on top (schools, a parent-school chat
 * card, past papers) and two wider ones below (universities, bursaries). Each coloured tile has its own colour and a
 * swipe carousel of real listings; with no listings it still shows its links. Phones: one column; tablets: two.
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
  const schoolItems: CarouselItem[] = schools.slice(0, 8).map((s) => ({
    href: `/schools/${s.slug}`,
    name: s.name,
    imageUrl: s.imageUrl,
    sub: s.district,
    price: s.feesFrom !== null ? `${ugx(s.feesFrom)} / term` : null,
    rating: s.rating,
    reviewCount: s.reviewCount,
    verified: s.verified,
  }));
  const institutionItems: CarouselItem[] = institutions.slice(0, 8).map((i) => ({
    href: `/institutions/${i.slug}`,
    name: i.name,
    imageUrl: i.imageUrl,
    sub: `${label(i.type)} · ${i.district}`,
    price: null,
    rating: i.rating,
    reviewCount: i.reviewCount,
    verified: true, // only verified listings appear in public search
  }));
  const materialItems: CarouselItem[] = materials.slice(0, 8).map((m) => ({
    href: `/materials/${m.slug}`,
    name: m.name,
    imageUrl: m.imageUrl,
    sub: `${label(m.type)} · ${m.subject}`,
    price: null,
    rating: m.rating,
    reviewCount: m.reviewCount,
    verified: false,
    tag: m.priceUGX === 0 ? 'Free' : ugx(m.priceUGX),
  }));
  const bursaryItems: CarouselItem[] = bursaries.slice(0, 8).map((b) => ({
    href: b.provider
      ? `/${b.provider.kind === 'school' ? 'schools' : 'institutions'}/${b.provider.slug}`
      : '/bursaries',
    name: b.title,
    imageUrl: b.provider?.logoUrl ?? null,
    sub: [b.provider?.name, b.provider?.district].filter(Boolean).join(' · '),
    price: null,
    rating: 0,
    reviewCount: 0,
    verified: false,
    tag: coverText(b),
  }));

  return (
    <section aria-labelledby="explore-title" className="container-page pt-10 md:pt-14">
      <div className="mx-auto max-w-2xl text-center">
        <h2
          id="explore-title"
          className="text-[24px] leading-[1.15] font-[900] tracking-[-0.02em] text-[#111111] md:text-[32px]"
        >
          Everything for school in one place
        </h2>
        <p className="mt-3 text-[15px] text-muted md:text-[16.5px]">
          Find a school, ask questions, compare fees, get help with fees and buy study materials, all checked
          by our team.
        </p>
      </div>

      {/* Owner's grid (2026-12-14): three tiles on top, two wider tiles below, 1072px wide. */}
      <div className="mx-auto mt-7 grid max-w-[1072px] grid-cols-1 gap-3 md:mt-9 md:grid-cols-2 md:gap-4 lg:grid-cols-6">
        <Tile
          tone={TONE.blue}
          href="/schools"
          title="Schools"
          sub="Nursery, primary and secondary, with real fees."
          links={[
            [Baby, 'Nursery', '/schools/nursery'],
            [School, 'Primary', '/schools/primary'],
            [Building2, 'Secondary', '/schools/secondary'],
          ]}
          className="lg:col-span-2"
        >
          <ListingCarousel label="Schools" items={schoolItems} perView={1} />
        </Tile>

        <ChatCard image={schools[1]?.imageUrl ?? schools[0]?.imageUrl ?? null} className="lg:col-span-2" />

        <Tile
          tone={TONE.purple}
          href="/materials"
          title="Past papers & notes"
          sub="Study materials from verified teachers."
          links={[
            [BookOpen, 'Past papers', '/materials/past-papers'],
            [BookOpen, 'Notes', '/materials/notes'],
          ]}
          className="md:col-span-2 lg:col-span-2"
        >
          <ListingCarousel label="Study materials" items={materialItems} perView={1} />
        </Tile>

        <Tile
          tone={TONE.orange}
          href="/institutions"
          title="Universities & colleges"
          sub="Programmes, tuition and intakes."
          links={[
            [GraduationCap, 'Universities', '/universities'],
            [Building2, 'Colleges', '/colleges'],
            [School, 'Vocational', '/vocational'],
          ]}
          className="lg:col-span-3"
        >
          <ListingCarousel label="Universities and colleges" items={institutionItems} />
        </Tile>

        <Tile
          tone={TONE.teal}
          href="/bursaries"
          title="Bursaries"
          sub="Help with school fees, from verified schools."
          links={[
            [Baby, 'Nursery', '/bursaries?level=NURSERY'],
            [School, 'Primary', '/bursaries?level=PRIMARY'],
            [Building2, 'Secondary', '/bursaries?level=SECONDARY'],
            [GraduationCap, 'University', '/bursaries?level=TERTIARY'],
          ]}
          className="lg:col-span-3"
        >
          {bursaryItems.length > 0 ? (
            <ListingCarousel label="Bursaries" items={bursaryItems} />
          ) : (
            <div className="mt-auto flex items-center gap-3 rounded-[16px] bg-white/95 p-3.5 text-ink">
              <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[#fdf0df] text-[#8a4b00]">
                <HandCoins className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-bold">New bursaries every term</span>
                <span className="block text-[12.5px] text-muted">
                  None open right now. Pick a level to see past ones and how to apply.
                </span>
              </span>
            </div>
          )}
        </Tile>
      </div>
    </section>
  );
}

const pill =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[12.5px] font-semibold text-white ring-1 ring-white/30 backdrop-blur transition-colors hover:bg-white/25 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none';

/** A coloured tile: title and arrow (links), pill links, then its carousel. Soft light and a faint line grid. */
function Tile({
  tone,
  href,
  title,
  sub,
  links,
  className,
  children,
}: {
  tone: string;
  href: string;
  title: string;
  sub: string;
  links: [LucideIcon, string, string][];
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'relative isolate flex min-w-0 flex-col gap-3 overflow-hidden rounded-[20px] p-4 text-white ring-1 ring-black/5 md:p-5',
        tone,
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-24 -z-10 size-72 rounded-full bg-white/15 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[.07] [background-image:linear-gradient(rgba(255,255,255,1)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,1)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(180deg,#000,transparent_70%)]"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[21px] leading-[1.15] font-[900] tracking-[-0.01em] text-white md:text-[23px]">
            <Link href={href} className="hover:underline focus-visible:underline focus-visible:outline-none">
              {title}
            </Link>
          </h3>
          <p className="mt-1 text-[13.5px] text-white/90">{sub}</p>
        </div>
        <Link
          href={href}
          aria-label={`See all: ${title}`}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink transition-colors hover:bg-orange hover:text-on-orange focus-visible:ring-4 focus-visible:ring-white/50 focus-visible:outline-none"
        >
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {links.map(([Icon, text, to]) => (
          <li key={to}>
            <Link href={to} className={pill}>
              <Icon className="size-3.5" aria-hidden /> {text}
            </Link>
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}

/** Light card: a short parent ↔ school chat, then the message it carries. */
function ChatCard({ image, className }: { image: string | null; className?: string }) {
  return (
    <div
      className={cn(
        'relative flex min-w-0 flex-col overflow-hidden rounded-[20px] bg-[#fdf3e4] p-4 ring-1 ring-[#f4dfbf] md:p-5',
        className,
      )}
    >
      <div className="relative flex min-h-[150px] flex-1 items-center">
        <span className="absolute top-1/2 left-0 size-24 -translate-y-1/2 overflow-hidden rounded-full bg-white ring-4 ring-white sm:size-28">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- listing photo from storage
            <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <School className="m-auto mt-8 size-12 text-orange-text" aria-hidden />
          )}
        </span>
        <ul className="relative ml-auto w-[68%] space-y-1.5 text-[12.5px] leading-snug" aria-hidden>
          <li className="w-fit max-w-full rounded-[12px] rounded-bl-[4px] bg-white px-3 py-2 text-ink shadow-sm">
            Hello! Do you have places in P.4 for next year?
          </li>
          <li className="ml-auto w-fit max-w-full rounded-[12px] rounded-br-[4px] bg-[#1e3a8a] px-3 py-2 text-white shadow-sm">
            Yes. Interviews are on 12 January. You can apply online.
          </li>
          <li className="flex w-fit max-w-full items-end gap-1.5 rounded-[12px] rounded-bl-[4px] bg-white px-3 py-2 text-ink shadow-sm">
            Great, we will visit on Saturday.
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] text-muted">
              10:42 <CheckCheck className="size-3 text-[#2f5fc4]" />
            </span>
          </li>
        </ul>
      </div>
      <h3 className="mt-4 text-[21px] leading-[1.15] font-[900] tracking-[-0.01em] text-[#7a3a00] md:text-[23px]">
        Ask. Visit. Apply.
      </h3>
      <p className="mt-1 text-[14px] text-muted">
        Message a school, book a visit and apply, all from the school&rsquo;s page.
      </p>
      <Link
        href="/schools"
        className="mt-4 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-[9px] bg-orange px-4 text-[14px] font-bold text-on-orange hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
      >
        Find a school <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
