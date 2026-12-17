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
  Upload,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'How it works',
  description:
    'Find, compare and contact verified schools, universities and colleges in Uganda, and buy or download study materials.',
};

type Step = { Icon: LucideIcon; text: React.ReactNode };

const PARENTS: Step[] = [
  {
    Icon: Search,
    text: (
      <>
        <b>Search</b> by level, district, fees and boarding, or for courses and study materials.
      </>
    ),
  },
  {
    Icon: BadgeCheck,
    text: (
      <>
        Every result is a <b>verified listing</b>, checked by our team before it goes live.
      </>
    ),
  },
  {
    Icon: Heart,
    text: (
      <>
        <b>Save</b> the ones you like and come back to them from any phone or computer.
      </>
    ),
  },
  {
    Icon: GitCompare,
    text: (
      <>
        <b>Compare up to 3</b> side by side: fees, levels, facilities and reviews.
      </>
    ),
  },
  {
    Icon: MessageSquare,
    text: (
      <>
        <b>Send a free message</b>. The school sees your name, phone and message and replies to you.
      </>
    ),
  },
  {
    Icon: Star,
    text: (
      <>
        <b>Leave a review</b>: one per person for each school or material, read by our team before it shows.
      </>
    ),
  },
];

const SCHOOLS: Step[] = [
  {
    Icon: Building2,
    text: (
      <>
        <b>List your school for free</b>: fees, levels, admissions, photos and contacts.
      </>
    ),
  },
  {
    Icon: ClipboardCheck,
    text: (
      <>
        <b>We check it</b> before it goes live. Later changes to fees, programmes or documents are checked
        again; the approved version stays visible meanwhile.
      </>
    ),
  },
  {
    Icon: Inbox,
    text: (
      <>
        <b>Get messages</b> from parents and students and answer them from your inbox.
      </>
    ),
  },
];

const SELLERS: Step[] = [
  {
    Icon: Upload,
    text: (
      <>
        <b>Upload</b> notes, past papers, revision guides and videos, free or paid.
      </>
    ),
  },
  {
    Icon: BadgeCheck,
    text: (
      <>
        Each material is <b>published after review</b> by our team.
      </>
    ),
  },
  {
    Icon: Wallet,
    text: (
      <>
        Learners pay by Mobile Money or card. <b>Request a payout</b> of your earnings to Mobile Money or
        bank.
      </>
    ),
  },
];

const PROMISES: { Icon: LucideIcon; title: string; body: string }[] = [
  {
    Icon: ShieldCheck,
    title: 'Verified only',
    body: 'Only checked listings and materials appear in search.',
  },
  {
    Icon: Tag,
    title: 'Featured is labelled',
    body: 'Paid places say “Featured”, match your search and are never part of rankings.',
  },
  { Icon: Star, title: 'Moderated reviews', body: 'Read before publishing, one per person for each item.' },
];

/** Numbered steps down a dashed line, like a checklist. */
function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol className="mx-auto max-w-[520px]">
      {steps.map(({ Icon, text }, i) => (
        <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
          {i < steps.length - 1 && (
            <span
              aria-hidden
              className="absolute top-10 bottom-1 left-5 border-l-2 border-dashed border-orange/50"
            />
          )}
          <span className="relative grid size-10 shrink-0 place-items-center rounded-full border-2 border-orange/70 bg-white text-[14.5px] font-extrabold text-navy tabular-nums">
            {String(i + 1).padStart(2, '0')}
          </span>
          <p className="flex gap-2.5 pt-2 text-[16.5px] leading-relaxed text-muted [&_b]:font-bold [&_b]:text-ink">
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
      className={cn('scroll-mt-28 py-12 md:py-14', tint && 'my-4 rounded-[24px] bg-[#f4f7f5] px-4 md:px-8')}
    >
      <div className="text-center">
        <p className="text-xs font-bold tracking-[0.16em] text-orange-text uppercase">{eyebrow}</p>
        <h2
          id={`${id}-t`}
          className="mt-2 text-[25.5px] font-extrabold tracking-tight text-ink md:text-[30px]"
        >
          {title}
        </h2>
      </div>
      <div className="mt-8">
        <Timeline steps={steps} />
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-2">{cta}</div>
    </section>
  );
}

const btn =
  'inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[15.5px] font-bold transition-colors';

export default function HowItWorksPage() {
  return (
    // White right down to the footer (covers the layout's bottom padding).
    <div className="-mb-16 bg-white pb-16">
      {/* Black and green top band (owner, 2026-12-12). */}
      <GlowBand>
        <header className="mx-auto max-w-2xl px-3 pt-12 pb-10 text-center md:pt-16">
          <h1 className="text-[36px] leading-tight font-[900] tracking-tight text-white md:text-[46px]">
            How It Works
          </h1>
          <p className="mt-3 text-[16.5px] text-white/85 md:text-[17.5px]">
            Find the school or course that fits your child, with verified listings, clear fees and easy
            comparisons.
          </p>
          <nav aria-label="On this page" className="mt-6 flex flex-wrap justify-center gap-2 text-[14.5px]">
            {[
              ['#parents', 'Parents & students'],
              ['#schools', 'Schools & institutions'],
              ['#sellers', 'Teachers & publishers'],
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
                List your school <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/register?type=INSTITUTION_ADMIN"
                className={`${btn} border border-line text-navy hover:bg-page`}
              >
                List your institution
              </Link>
              <Link href="/for-schools" className={`${btn} text-navy hover:underline`}>
                Plans & pricing
              </Link>
            </>
          }
        />

        <Block
          id="sellers"
          eyebrow="Teachers & publishers"
          title="Sell your study materials"
          steps={SELLERS}
          cta={
            <Link href="/register?type=PROVIDER" className={`${btn} bg-navy text-white hover:bg-navy-deep`}>
              Start selling <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        />

        <section
          aria-labelledby="promises-t"
          className="my-4 rounded-[24px] bg-[#f4f7f5] px-4 py-12 md:px-8 md:py-14"
        >
          <h2 id="promises-t" className="text-center text-[23.5px] font-extrabold tracking-tight text-ink">
            What you can trust
          </h2>
          <ul className="mx-auto mt-6 grid max-w-4xl gap-3 sm:grid-cols-3">
            {PROMISES.map(({ Icon, title, body }) => (
              <li key={title} className="rounded-[14px] border border-line p-4">
                <Icon className="size-5 text-orange" aria-hidden />
                <p className="mt-2 text-[16.5px] font-bold text-ink">{title}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Closing call to action, soft light from both sides */}
        <section className="relative isolate overflow-hidden rounded-[18px] border border-line bg-white px-6 py-14 text-center">
          <p className="text-xs font-bold tracking-[0.16em] text-orange-text uppercase">
            Verified schools and easy comparisons
          </p>
          <h2 className="mx-auto mt-3 max-w-md text-[28px] leading-tight font-extrabold tracking-tight text-ink md:text-[32px]">
            Your next school is just a search away!
          </h2>
          <Link href="/schools" className={`${btn} mt-6 bg-navy text-white hover:bg-navy-deep`}>
            Get started <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      </div>
    </div>
  );
}
