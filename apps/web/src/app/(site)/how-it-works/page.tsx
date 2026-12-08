import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  ClipboardCheck,
  GitCompare,
  Heart,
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

type Step = { Icon: LucideIcon; title: string; body: string };

const PARENTS: Step[] = [
  {
    Icon: Search,
    title: 'Search',
    body: 'Look for schools by level, district, fees and boarding, or for courses and study materials. Every result is a verified listing.',
  },
  {
    Icon: Heart,
    title: 'Shortlist and compare',
    body: 'Save the ones you like, then compare up to 3 of the same kind side by side: fees, levels, facilities and reviews.',
  },
  {
    Icon: MessageSquare,
    title: 'Enquire for free',
    body: 'Send an enquiry straight to the school or institution. They see your name, phone and message so they can reply.',
  },
  {
    Icon: Star,
    title: 'Share your experience',
    body: 'Leave an honest review. One review per person for each school or material, checked by our team before it shows.',
  },
];

const PROVIDERS: Step[] = [
  {
    Icon: Building2,
    title: 'List your school for free',
    body: 'Create an account and add your fees, levels, admissions, photos and contacts.',
  },
  {
    Icon: ClipboardCheck,
    title: 'We check it',
    body: 'Our team verifies every listing before it goes live. Later changes to fees, programmes or documents are checked again; the approved version stays visible meanwhile.',
  },
  {
    Icon: MessageSquare,
    title: 'Get enquiries',
    body: 'Parents and students contact you through your listing. Answer them from your enquiry inbox.',
  },
];

const SELLERS: Step[] = [
  {
    Icon: Upload,
    title: 'Upload materials',
    body: 'Teachers and publishers upload notes, past papers, revision guides and videos, free or paid.',
  },
  {
    Icon: BadgeCheck,
    title: 'Published after review',
    body: 'Each material is checked by our team before it appears in the library.',
  },
  {
    Icon: Wallet,
    title: 'Get paid',
    body: 'Learners pay by Mobile Money or card. Request a payout of your earnings, paid to Mobile Money or bank.',
  },
];

const PROMISES: Step[] = [
  {
    Icon: ShieldCheck,
    title: 'Verified listings only',
    body: 'Only listings and materials checked by our team appear in search.',
  },
  {
    Icon: Tag,
    title: 'Featured is always labelled',
    body: 'Paid placements say “Featured”, only show when they match your search, and are not part of rankings.',
  },
  {
    Icon: Star,
    title: 'Moderated reviews',
    body: 'Reviews are read before publishing, one per person for each item.',
  },
];

function Steps({ steps, numbered = true }: { steps: Step[]; numbered?: boolean }) {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
      {steps.map(({ Icon, title, body }, i) => (
        <li key={title} className="relative rounded-[14px] border border-line bg-white p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-[12px] bg-navy text-orange">
              <Icon className="size-5" aria-hidden />
            </span>
            {numbered && (
              <span className="font-display text-sm font-extrabold text-muted" aria-hidden>
                Step {i + 1}
              </span>
            )}
          </div>
          <h3 className="mt-4 text-[16px] font-bold text-ink">{title}</h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{body}</p>
        </li>
      ))}
    </ol>
  );
}

function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="container-page pt-12 md:pt-16">
      <p className="font-display text-xs font-bold tracking-[0.16em] text-orange-text uppercase">{eyebrow}</p>
      <h2
        id={id}
        className="mt-2 text-[24px] leading-tight font-extrabold tracking-tight text-navy md:text-[30px]"
      >
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

const btn = 'inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-display text-[13px] font-bold';

export default function HowItWorksPage() {
  return (
    <>
      <section className="bg-[#0a0a0a] text-white">
        <div className="container-page py-14 text-center md:py-20">
          <h1 className="text-[30px] leading-tight font-extrabold tracking-tight text-white md:text-[41px]">
            How it works
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[15px] text-white/80 md:text-[16px]">
            One place to find and compare verified schools, universities and colleges in Uganda, and to buy or
            download study materials.
          </p>
          <nav aria-label="On this page" className="mt-7 flex flex-wrap justify-center gap-2 text-[13px]">
            {[
              ['#parents', 'Parents & students', Search],
              ['#schools', 'Schools & institutions', Building2],
              ['#sellers', 'Teachers & publishers', BookOpen],
            ].map(([href, label, Icon]) => {
              const I = Icon as LucideIcon;
              return (
                <a
                  key={href as string}
                  href={href as string}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 bg-white/[.06] px-4 font-semibold hover:border-white/30 hover:bg-white/10"
                >
                  <I className="size-4 text-orange" aria-hidden />
                  {label as string}
                </a>
              );
            })}
          </nav>
        </div>
      </section>

      <Section id="parents" eyebrow="Parents & students" title="Find the right school or course">
        <Steps steps={PARENTS} />
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/search?category=schools"
            className={`${btn} bg-orange text-navy hover:bg-orange-hover`}
          >
            Start searching <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link href="/compare" className={`${btn} border border-line bg-white text-navy hover:bg-page`}>
            <GitCompare className="size-4" aria-hidden /> Compare
          </Link>
        </div>
      </Section>

      <Section id="schools" eyebrow="Schools & institutions" title="Reach parents and students">
        <Steps steps={PROVIDERS} />
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/register?type=SCHOOL_ADMIN" className={`${btn} bg-navy text-white hover:bg-navy-deep`}>
            List your school <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link
            href="/register?type=INSTITUTION_ADMIN"
            className={`${btn} border border-line bg-white text-navy hover:bg-page`}
          >
            List your institution
          </Link>
          <Link href="/for-schools" className={`${btn} text-navy hover:underline`}>
            Plans & pricing
          </Link>
        </div>
      </Section>

      <Section id="sellers" eyebrow="Teachers & publishers" title="Sell your study materials">
        <Steps steps={SELLERS} />
        <div className="mt-6">
          <Link href="/register?type=PROVIDER" className={`${btn} bg-navy text-white hover:bg-navy-deep`}>
            Start selling <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </Section>

      <Section id="promises" eyebrow="Our promises" title="What you can trust">
        <Steps steps={PROMISES} numbered={false} />
      </Section>
    </>
  );
}
