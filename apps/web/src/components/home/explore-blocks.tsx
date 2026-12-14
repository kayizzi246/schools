import Link from 'next/link';
import {
  ArrowRight,
  Baby,
  BookOpen,
  Building2,
  CheckCheck,
  GraduationCap,
  School,
  type LucideIcon,
} from 'lucide-react';
import type { InstitutionResult, MaterialResult, SchoolResult } from '@edu/shared';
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

/**
 * One strong colour per tile (owner, 2026-12-14: "use strong colours like yellow"): yellow, sky blue, pink and orange,
 * with deep text in the same family (all 7:1 or better on the lightest stop).
 */
type Tone = { bg: string; ink: string; pill: string };
const TONE: Record<'blue' | 'purple' | 'orange' | 'teal', Tone> = {
  // Schools
  blue: {
    bg: 'bg-[linear-gradient(135deg,#fde047_0%,#facc15_100%)] ring-[#eab308]/40',
    ink: 'text-[#422006]',
    pill: 'text-[#422006] ring-[#ca8a04]/40 hover:bg-[#422006] hover:text-white',
  },
  // Past papers
  purple: {
    bg: 'bg-[linear-gradient(135deg,#f9a8d4_0%,#f472b6_100%)] ring-[#ec4899]/40',
    ink: 'text-[#500724]',
    pill: 'text-[#500724] ring-[#db2777]/40 hover:bg-[#500724] hover:text-white',
  },
  // Universities
  orange: {
    bg: 'bg-[linear-gradient(135deg,#7dd3fc_0%,#38bdf8_100%)] ring-[#0ea5e9]/40',
    ink: 'text-[#082f49]',
    pill: 'text-[#082f49] ring-[#0284c7]/40 hover:bg-[#082f49] hover:text-white',
  },
  // Bursaries
  teal: {
    bg: 'bg-[linear-gradient(135deg,#fdba74_0%,#fb923c_100%)] ring-[#f97316]/40',
    ink: 'text-[#431407]',
    pill: 'text-[#431407] ring-[#ea580c]/40 hover:bg-[#431407] hover:text-white',
  },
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

      {/*
        Owner's grid (2026-12-14, "Grid Three"): a tall tile on the left (schools), two wide tiles stacked in the middle
        (universities, past papers), and on the right a taller tile over a short one (chat card, bursaries).
        Tablets: schools and universities side by side, past papers full width, then the chat card and bursaries.
        Phones: one column.
      */}
      <div className="mx-auto mt-7 grid max-w-[1320px] grid-cols-1 gap-3 md:mt-9 md:grid-cols-2 md:gap-4 xl:grid-cols-[1fr_1.45fr_0.78fr]">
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
          className="xl:row-span-2"
        >
          <ListingCarousel label="Schools" items={schoolItems} perView={1} fill />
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
          className="xl:col-start-2 xl:row-start-1"
        >
          <ListingCarousel label="Universities and colleges" items={institutionItems} />
        </Tile>

        <Tile
          tone={TONE.purple}
          href="/materials"
          title="Past papers & notes"
          sub="Study materials from verified teachers."
          links={[
            [BookOpen, 'Past papers', '/materials/past-papers'],
            [BookOpen, 'Notes', '/materials/notes'],
          ]}
          className="md:col-span-2 xl:col-span-1 xl:col-start-2 xl:row-start-2"
        >
          <ListingCarousel label="Study materials" items={materialItems} />
        </Tile>

        <div className="flex min-w-0 flex-col gap-3 md:col-span-2 md:grid md:grid-cols-2 md:gap-4 xl:col-span-1 xl:col-start-3 xl:row-span-2 xl:row-start-1 xl:flex">
          <ChatCard image={schools[1]?.imageUrl ?? schools[0]?.imageUrl ?? null} className="flex-1" />
          <Tile
            tone={TONE.teal}
            href="/bursaries"
            title="Bursaries"
            sub={
              bursaries.length
                ? `${bursaries.length} open now: help with school fees.`
                : 'Help with school fees, from verified schools.'
            }
            links={[
              [Baby, 'Nursery', '/bursaries?level=NURSERY'],
              [School, 'Primary', '/bursaries?level=PRIMARY'],
              [Building2, 'Secondary', '/bursaries?level=SECONDARY'],
              [GraduationCap, 'University', '/bursaries?level=TERTIARY'],
            ]}
          />
        </div>
      </div>
    </section>
  );
}

const pill =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/80 px-3 text-[12px] font-semibold ring-1 transition-colors focus-visible:ring-4 focus-visible:outline-none';

/** A coloured tile: title and arrow (links), pill links, then its carousel. Soft light in the corner. */
function Tile({
  tone,
  href,
  title,
  sub,
  links,
  className,
  children,
}: {
  tone: Tone;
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
        'relative isolate flex min-w-0 flex-col gap-3 overflow-hidden rounded-[20px] p-4 text-ink ring-1 md:p-5',
        tone.bg,
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-24 -z-10 size-72 rounded-full bg-white/60 blur-3xl"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3
            className={cn('text-[18px] leading-[1.2] font-[900] tracking-[-0.01em] md:text-[19px]', tone.ink)}
          >
            <Link href={href} className="hover:underline focus-visible:underline focus-visible:outline-none">
              {title}
            </Link>
          </h3>
          <p className={cn('mt-1 text-[12.5px] font-medium opacity-85', tone.ink)}>{sub}</p>
        </div>
        <Link
          href={href}
          aria-label={`See all: ${title}`}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink shadow-sm transition-colors hover:bg-orange hover:text-on-orange focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
        >
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {links.map(([Icon, text, to]) => (
          <li key={to}>
            <Link href={to} className={cn(pill, tone.pill)}>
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
        'relative flex min-w-0 flex-col overflow-hidden rounded-[20px] bg-[#eaf4fb] p-4 ring-1 ring-[#cfe3f2] md:p-5',
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span className="size-12 shrink-0 overflow-hidden rounded-full bg-white ring-[3px] ring-white">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- listing photo from storage
            <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <School className="m-auto mt-3 size-6 text-orange-text" aria-hidden />
          )}
        </span>
        <span className="min-w-0 text-[12.5px] leading-tight">
          <span className="block font-bold text-ink">Admissions office</span>
          <span className="inline-flex items-center gap-1 text-[#0f6b3a]">
            <span className="size-1.5 rounded-full bg-[#1fa463]" aria-hidden /> Replies in a few hours
          </span>
        </span>
      </div>
      <ul className="mt-3 flex-1 space-y-1.5 text-[12px] leading-snug" aria-hidden>
        <li className="w-fit max-w-[88%] rounded-[12px] rounded-bl-[4px] bg-white px-3 py-2 text-ink shadow-sm">
          Hello! Do you have places in P.4 for next year?
        </li>
        <li className="ml-auto w-fit max-w-[88%] rounded-[12px] rounded-br-[4px] bg-[#0369a1] px-3 py-2 text-white shadow-sm">
          Yes. Interviews are on 12 January. You can apply online.
        </li>
        <li className="flex w-fit max-w-[88%] items-end gap-1.5 rounded-[12px] rounded-bl-[4px] bg-white px-3 py-2 text-ink shadow-sm">
          Great, we will visit on Saturday.
          <span className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] text-muted">
            10:42 <CheckCheck className="size-3 text-[#0369a1]" />
          </span>
        </li>
      </ul>
      <h3 className="mt-3 text-[18px] leading-[1.2] font-[900] tracking-[-0.01em] text-[#0c4a6e] md:text-[19px]">
        Ask. Visit. Apply.
      </h3>
      <p className="mt-1 text-[13px] text-muted">
        Message a school, book a visit and apply, all from the school&rsquo;s page.
      </p>
      <Link
        href="/schools"
        className="mt-3 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-[9px] bg-orange px-4 text-[14px] font-bold text-on-orange hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/40 focus-visible:outline-none"
      >
        Find a school <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
