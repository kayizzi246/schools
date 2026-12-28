import type { Metadata } from 'next';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { GlowBand } from '@/components/layout/glow-band';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ClipboardCheck,
  GitCompare,
  Heart,
  Inbox,
  MessageSquare,
  Search,
  ShieldCheck,
  Star,
  Tag,
  type LucideIcon,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'How it works',
  description:
    'Find, compare and contact verified schools, universities and colleges in Uganda, and buy or download study materials.',
  alternates: { canonical: '/how-it-works' },
};

type Step = { Icon: LucideIcon; text: React.ReactNode };

const PARENTS: Step[] = [
  {
    Icon: Search,
    text: (
      <>
        <b>Search</b> by level, place and fees.
      </>
    ),
  },
  {
    Icon: BadgeCheck,
    text: (
      <>
        <b>Trust it</b>. We verify every listing.
      </>
    ),
  },
  {
    Icon: Heart,
    text: (
      <>
        <b>Save</b> the ones you like.
      </>
    ),
  },
  {
    Icon: GitCompare,
    text: (
      <>
        <b>Compare</b> up to 3 side by side.
      </>
    ),
  },
  {
    Icon: MessageSquare,
    text: (
      <>
        <b>Send a message</b>, free. The school sees your name and phone.
      </>
    ),
  },
  {
    Icon: Star,
    text: (
      <>
        <b>Review</b> it. We read reviews before they show.
      </>
    ),
  },
];

const SCHOOLS: Step[] = [
  {
    Icon: Building2,
    text: (
      <>
        <b>List it</b> free: fees, photos and contacts.
      </>
    ),
  },
  {
    Icon: ClipboardCheck,
    text: (
      <>
        <b>We check it</b>, then it goes live. We also check later changes.
      </>
    ),
  },
  {
    Icon: Inbox,
    text: (
      <>
        <b>Get messages</b> and reply from your inbox.
      </>
    ),
  },
];

const PROMISES: { Icon: LucideIcon; title: string; body: string }[] = [
  {
    Icon: ShieldCheck,
    title: 'Verified only',
    body: 'Only checked listings show.',
  },
  {
    Icon: Tag,
    title: 'Featured is labelled',
    body: 'Paid places always say “Featured”.',
  },
  { Icon: Star, title: 'Moderated reviews', body: 'One per person, read first.' },
];

/** Numbered steps down a dashed line, like a checklist. */
function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol className="mx-auto max-w-[520px]">
      {steps.map(({ Icon, text }, i) => (
        <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
          {i < steps.length - 1 && (
            <span
              aria-hidden
              className="absolute top-10 bottom-1 left-5 border-l-2 border-dashed border-orange/50"
            />
          )}
          <span className="relative grid size-10 shrink-0 place-items-center rounded-full border-2 border-orange/70 bg-white text-[14px] font-extrabold text-navy tabular-nums">
            {String(i + 1).padStart(2, '0')}
          </span>
          <p className="flex gap-2.5 pt-2 text-[16px] leading-relaxed text-muted [&_b]:font-bold [&_b]:text-ink">
            <Icon className="mt-1 size-4 shrink-0 text-orange" aria-hidden />
            <span>{text}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

function Block({
  id,
  eyebrow,
  title,
  steps,
  cta,
  tint,
}: {
  /** A soft tinted panel instead of a plain white section (every other section, so the page has a rhythm). */
  tint?: boolean;
  id: string;
  eyebrow: string;
  title: string;
  steps: Step[];
  cta: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-t`}
      className={cn('section-y scroll-mt-28', tint && 'mb-4 rounded-[24px] bg-[#f4f7f5] px-4 md:px-6')}
    >
      <div className="text-center">
        <p className="text-xs font-bold tracking-[0.16em] text-orange-text uppercase">{eyebrow}</p>
        <h2
          id={`${id}-t`}
          className="mt-2 text-[25px] leading-tight font-[800] tracking-[-0.02em] text-[#111111] md:text-[31px]"
        >
          {title}
        </h2>
      </div>
      <div className="mt-6">
        <Timeline steps={steps} />
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">{cta}</div>
    </section>
  );
}

const btn =
  'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-bold transition-colors';

export default function HowItWorksPage() {
  return (
    // White right down to the footer (covers the layout's bottom padding).
    <div className="page-end bg-white">
      {/* Black and green top band (owner, 2026-12-12). */}
      <GlowBand>
        <header className="mx-auto max-w-2xl px-3 pt-6 pb-6 text-center md:pt-8 md:pb-8">
          <h1 className="text-[35px] leading-tight font-[800] tracking-tight text-white md:text-[45px]">
            How it works
          </h1>
          <p className="mt-3 text-[16px] text-white/85 md:text-[17px]">Search, compare, contact.</p>
          <nav aria-label="On this page" className="mt-5 flex flex-wrap justify-center gap-2 text-[14px]">
            {[
              ['#parents', 'Parents & students'],
              ['#schools', 'Schools & institutions'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="inline-flex min-h-10 items-center rounded-full border border-white/20 bg-white/[.05] px-4 font-semibold text-white transition-colors hover:bg-white/10"
              >
                {label}
              </a>
            ))}
          </nav>
        </header>
      </GlowBand>
      <div className="container-page">
        <Block
          id="parents"
          eyebrow="Parents & students"
          title="Find the right school or course"
          steps={PARENTS}
          cta={
            <>
              <Link href="/schools" className={`${btn} bg-orange text-on-orange hover:bg-orange-hover`}>
                Start searching <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href="#compare" className={`${btn} border border-line text-navy hover:bg-page`}>
                <GitCompare className="size-4" aria-hidden /> Compare
              </Link>
            </>
          }
        />

        <Block
          id="schools"
          tint
          eyebrow="Schools & institutions"
          title="Reach parents and students"
          steps={SCHOOLS}
          cta={
            <>
              <Link
                href="/register?type=SCHOOL_ADMIN"
                className={`${btn} bg-navy text-white hover:bg-navy-deep`}
              >
                List my school <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/register?type=INSTITUTION_ADMIN"
                className={`${btn} border border-line text-navy hover:bg-page`}
              >
                List my institution
              </Link>
              <Link href="/for-schools" className={`${btn} text-navy hover:underline`}>
                Plans & pricing
              </Link>
            </>
          }
        />

        <section aria-labelledby="promises-t" className="section-y rounded-[24px] bg-[#f4f7f5] px-4 md:px-6">
          <h2
            id="promises-t"
            className="text-center text-[25px] leading-tight font-[800] tracking-[-0.02em] text-[#111111] md:text-[31px]"
          >
            What you can trust
          </h2>
          <ul className="mx-auto mt-5 grid max-w-4xl gap-3 sm:grid-cols-3">
            {PROMISES.map(({ Icon, title, body }) => (
              <li key={title} className="rounded-[14px] border border-line p-3">
                <Icon className="size-5 text-orange" aria-hidden />
                <p className="mt-2 text-[16px] font-bold text-ink">{title}</p>
                <p className="mt-1 text-[14.5px] leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Closing call to action, soft light from both sides */}
        <section className="relative isolate section-t overflow-hidden bg-white px-5 text-center">
          <h2 className="mx-auto max-w-md text-[27px] leading-tight font-[800] tracking-[-0.02em] text-[#111111] md:text-[31px]">
            Ready to find a school?
          </h2>
          <Link href="/schools" className={`${btn} mt-5 bg-navy text-white hover:bg-navy-deep`}>
            Start searching <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      </div>
    </div>
  );
}
