import { BadgeCheck, MessageCircle, Star, Wallet, type LucideIcon } from 'lucide-react';
import { Reveal } from '@/components/motion/reveal';
import { cn } from '@/lib/utils';
import { BRAND } from '@/lib/brand';

/**
 * Shared parts of the profile pages (institution, programme, material), in the school profile's look.
 * Wrap a page in `<ProfilePage>`; sections scroll under the header and the sticky strip.
 */

export const profileAction =
  'h-11 gap-1.5 rounded-[9px] border-line bg-white px-3.5 font-semibold text-navy transition-[background-color,border-color,transform] duration-200 hover:border-navy/35 hover:bg-page active:scale-[.97]';
/** The main action on a profile ("Send enquiry"): orange with navy text, like every primary button. */
export const profilePrimary =
  'h-11 gap-1.5 rounded-[9px] px-4 font-bold transition-[background-color,transform] duration-200 active:scale-[.97]';

/** Scroll offset for anchors: header plus the sticky strip. */
export const anchorScroll = 'scroll-mt-[calc(var(--header-offset)+19px+var(--strip-h,0px))]';
/** Sticky offset for the right-hand column. */
export const asideSticky = 'lg:sticky lg:top-[calc(var(--header-offset)+16px+var(--strip-h,0px))]';

/**
 * One step smaller type on the off-white page colour, like the rest of the site; the content sits in white panels
 * (owner, 2026-12-12, after a property-listing reference).
 * `narrow` is for the school profile: a small section list and one easy-to-read column of cards.
 */
export function ProfilePage({ children, narrow }: { children: React.ReactNode; narrow?: boolean }) {
  return (
    <div className="profile-page text-compact profile-text -mb-10 pb-10 text-base">
      <div className={cn('container-page pt-3 max-sm:px-2', narrow ? 'max-w-[1200px]' : 'max-w-[1240px]')}>
        {children}
      </div>
    </div>
  );
}

/** Logo or picture tile with an optional "Verified listing" pill under it. */
export function ProfileLogo({
  src,
  fallback,
  verified,
  tall,
  logo,
  small,
}: {
  src?: string | null;
  /** Shown when there is no picture: initials or an icon. */
  fallback: React.ReactNode;
  verified?: boolean;
  /** A book cover (3:4) instead of a square logo. */
  tall?: boolean;
  /** The picture is a logo: shown whole on white instead of cropped. */
  logo?: boolean;
  /** A compact square next to the title (the verified tick then sits in the title line instead). */
  small?: boolean;
}) {
  if (small)
    return (
      <div
        className={cn(
          'size-24 shrink-0 overflow-hidden rounded-[16px] bg-white md:size-[104px]',
          // A logo sits whole inside the box, with white space round it (never touching the rounded corners).
          logo ? 'p-2.5 ring-1 ring-line md:p-3' : 'shadow-[0_0_0_1px_rgb(16_24_40/0.06)]',
        )}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, already sized
          <img
            src={src}
            alt=""
            className={cn(
              'h-full w-full',
              logo
                ? 'object-contain [image-rendering:-webkit-optimize-contrast]'
                : 'rounded-[14px] object-cover',
            )}
          />
        ) : (
          <div
            aria-hidden
            className="flex h-full w-full items-center justify-center rounded-[10px] bg-cream text-lg font-extrabold text-navy"
          >
            {fallback}
          </div>
        )}
        {verified && <span className="sr-only">Verified listing</span>}
      </div>
    );
  return (
    <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col sm:items-start">
      <div
        className={cn(
          'overflow-hidden rounded-[20px] border border-line bg-white',
          logo ? 'p-3' : 'p-1.5',
          tall ? 'h-32 w-24 md:h-[150px] md:w-28' : 'size-24 md:size-28',
        )}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, already sized
          <img
            src={src}
            alt=""
            className={cn('h-full w-full rounded-[14px]', logo ? 'object-contain' : 'object-cover')}
          />
        ) : (
          <div
            aria-hidden
            className="flex h-full w-full items-center justify-center rounded-[14px] bg-cream font-display text-2xl font-extrabold text-navy"
          >
            {fallback}
          </div>
        )}
      </div>
      {verified && (
        <span className="inline-flex items-center gap-1 rounded-full bg-ok-bg px-2.5 py-1 text-[13px] font-bold text-ok">
          <BadgeCheck className="size-3.5" aria-hidden /> Verified listing
        </span>
      )}
    </div>
  );
}

/** Title, a meta line and the key facts in a divided row. */
export function ProfileTitle({
  title,
  eyebrow,
  meta,
  facts,
}: {
  title: string;
  eyebrow?: React.ReactNode;
  meta?: React.ReactNode;
  facts?: [string, React.ReactNode][];
}) {
  return (
    <div className="min-w-0">
      {eyebrow && <div className="mb-2 flex flex-wrap gap-2">{eyebrow}</div>}
      <h1 className="text-[27px] leading-tight font-black tracking-tight text-ink md:text-[35px]">{title}</h1>
      {meta && (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-muted">{meta}</p>
      )}
      {facts && facts.length > 0 && (
        <dl className="mt-3 flex flex-wrap gap-y-3">
          {facts.map(([k, v]) => (
            <div key={k} className="border-l border-line px-4 first:border-l-0 first:pl-0">
              <dt className="text-[14px] text-muted">{k}</dt>
              <dd className="mt-0.5 text-[16px] font-bold text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** The big rating number, stars and (when there is one) how the reviews spread. */
export function RatingBox({
  avg,
  count,
  breakdown,
  href = '#reviews',
  caption,
}: {
  avg: number;
  count: number;
  breakdown?: Record<string, number>;
  href?: string;
  /** Replaces "N total reviews", e.g. for a programme showing its institution's rating. */
  caption?: string;
}) {
  const max = Math.max(1, ...Object.values(breakdown ?? {}));
  return (
    <div className="flex items-center gap-5 rounded-[12px] border border-line bg-white p-3">
      <div className="text-center">
        <p className="font-display text-[47px] leading-none font-extrabold text-ink tabular-nums">
          {count ? avg.toFixed(1) : '–'}
        </p>
        <p
          className="mt-1.5 flex justify-center gap-0.5"
          role="img"
          aria-label={`Rated ${avg.toFixed(1)} out of 5`}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              className={cn(
                'size-4',
                n <= Math.round(avg) ? 'fill-orange text-orange' : 'fill-line text-line',
              )}
              aria-hidden
            />
          ))}
        </p>
        <a href={href} className="mt-1 block text-[13.5px] font-semibold text-orange-text hover:underline">
          {caption ?? (count ? `${count} total reviews` : 'No reviews yet')}
        </a>
      </div>
      {breakdown && (
        <ul className="w-[200px] space-y-1.5 sm:w-[230px]" aria-label="Rating breakdown">
          {[5, 4, 3, 2, 1].map((n) => {
            const c = breakdown[n] ?? 0;
            return (
              <li key={n} className="flex items-center gap-2 text-[13.5px]">
                <span className="inline-flex w-7 items-center gap-0.5 font-semibold text-ink">
                  {n} <Star className="size-3 fill-ink text-ink" aria-hidden />
                </span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-page">
                  <span
                    className="block h-full rounded-full bg-orange"
                    style={{ width: `${(c / max) * 100}%` }}
                  />
                </span>
                <span className="w-7 text-right font-semibold text-ink tabular-nums">{c}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** The orange-edged price box at the start of the sticky strip. */
export function PriceBox({ label, unit, value }: { label: string; unit?: string; value: string }) {
  return (
    <div className="relative overflow-hidden rounded-[10px] border border-line bg-white py-2 pr-3 pl-11 text-left">
      <span
        aria-hidden
        className="absolute top-0 left-0 grid size-7 place-items-center rounded-br-[8px] bg-orange text-on-orange"
      >
        <Wallet className="size-4" />
      </span>
      <p className="flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-muted">
        {label}
        {unit && (
          <span className="rounded-full bg-orange/15 px-2 py-px text-[10px] font-bold text-orange-text uppercase">
            {unit}
          </span>
        )}
      </p>
      <p className="font-display text-[21px] leading-tight font-extrabold text-ink tabular-nums">{value}</p>
    </div>
  );
}

/** Grid classes for the sticky strip: price box · summary · actions. */
export const stripClass =
  'mt-3 grid gap-3 rounded-[12px] border border-line bg-white p-3 md:grid-cols-[250px_minmax(0,1fr)] md:items-center md:p-3.5 xl:grid-cols-[250px_minmax(0,1fr)_auto]';

/** A content section: a white card with a thin border, a plain title with a small icon (owner's reference, 2026-12-12). */
export function Section({
  id,
  icon: Icon,
  title,
  tone,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  tone: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(anchorScroll, 'rounded-[14px] border border-line bg-white p-3 md:p-4')}
    >
      <Reveal>
        <div className="mb-3 flex items-center gap-2">
          <Icon className={cn('size-[18px] shrink-0', tone.replace(/bg-\S+/g, ''))} aria-hidden />
          <h2 id={`${id}-title`} className="text-[20px] font-extrabold tracking-tight text-ink">
            {title}
          </h2>
        </div>
        {children}
      </Reveal>
    </section>
  );
}

/** White pill with an orange dot (or an icon). */
export function Pill({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[14px] font-semibold text-ink">
      {icon ?? <span aria-hidden className="size-1.5 rounded-full bg-orange" />}
      {children}
    </span>
  );
}

/** "Label:" with a row of pills under it, two per row from sm up. */
export function OverviewGrid({ title, rows }: { title: string; rows: [string, string[]][] }) {
  return (
    <section aria-labelledby="overview-title" className="pb-6">
      <h2 id="overview-title" className="mb-4 text-[23px] font-extrabold tracking-tight text-ink">
        {title}
      </h2>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {rows.map(([k, vs]) => (
          <div key={k}>
            <dt className="text-[14px] font-medium text-muted">{k}:</dt>
            <dd className="mt-2 flex flex-wrap gap-2">
              {vs.map((v) => (
                <Pill key={v}>{v}</Pill>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The "Good to know" box under the enquiry or buy card. */
export function GoodToKnow({
  items,
}: {
  items: { icon: LucideIcon; tone: string; text: React.ReactNode }[];
}) {
  return (
    <div className="rounded-[12px] border border-line bg-white p-3">
      <h2 className="font-heading text-base font-bold text-ink">Good to know</h2>
      <ul className="mt-3 space-y-2.5 text-sm">
        {items.map(({ icon: Icon, tone, text }, i) => (
          <li key={i} className="flex gap-2">
            <Icon className={cn('mt-0.5 size-4 shrink-0', tone)} aria-hidden />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * "Chat on WhatsApp": opens WhatsApp with a ready greeting (most parents in Uganda contact schools this way).
 * Shown only when the listing gives a WhatsApp number (stored as +256…).
 */
export function WhatsAppButton({ number, name }: { number: string | null | undefined; name: string }) {
  if (!number) return null;
  const digits = number.replace(/[^0-9]/g, '');
  const text = `Hello ${name}, I found you on ${BRAND} and would like to ask about admissions.`;
  return (
    <a
      href={`https://wa.me/${digits}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-11 items-center gap-1.5 rounded-[9px] bg-navy px-4 text-sm font-bold text-white transition-[background-color,transform] duration-200 hover:bg-navy-deep active:scale-[.97]"
    >
      <MessageCircle className="size-4" aria-hidden /> Chat on WhatsApp
    </a>
  );
}
