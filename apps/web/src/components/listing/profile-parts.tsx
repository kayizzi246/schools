import { BadgeCheck, MessageCircle, Star, type LucideIcon } from 'lucide-react';
import { toneOf } from '@/components/ui/placeholder-image';
import { LogoImg } from '@/components/ui/logo-img';
import { cn } from '@/lib/utils';
import { BRAND } from '@/lib/brand';

/**
 * Shared parts of the profile pages (institution, programme, material), in the school profile's look.
 * Wrap a page in `<ProfilePage>`; sections scroll under the header and the sticky strip.
 */

export const profileAction =
  'h-11 gap-1.5 rounded-[9px] border-line bg-white px-3.5 font-semibold text-navy transition-[background-color,border-color,transform] duration-200 hover:border-navy/35 hover:bg-page active:scale-[.97]';
/** Scroll offset for anchors: header plus the sticky strip. */
export const anchorScroll = 'scroll-mt-[calc(var(--header-offset)+19px+var(--strip-h,0px))]';
/**
 * One step smaller type on the off-white page colour, like the rest of the site; the content sits in white panels
 * (owner, 2026-12-12, after a property-listing reference).
 * `narrow` is for the school profile: a small section list and one easy-to-read column of cards.
 */
export function ProfilePage({ children, narrow }: { children: React.ReactNode; narrow?: boolean }) {
  return (
    <div className="profile-page text-compact profile-text page-end text-base">
      <div className={cn('container-page pt-2 md:pt-2.5', narrow ? 'max-w-[1200px]' : 'max-w-[1240px]')}>
        {children}
      </div>
    </div>
  );
}

/** Logo or picture tile with an optional "Verified listing" pill under it. */
export function ProfileLogo({
  src,
  name,
  fallback,
  verified,
  tall,
  logo,
  small,
}: {
  src?: string | null;
  /** Gives the letters their colour. */
  name: string;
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
        {src && logo ? (
          <LogoImg src={src} size={84} />
        ) : src ? (
          // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, already sized
          <img src={src} alt="" className="h-full w-full rounded-[14px] object-cover" />
        ) : (
          <div
            aria-hidden
            className={cn(
              'flex h-full w-full items-center justify-center rounded-[12px] text-3xl font-extrabold text-white',
              toneOf(name),
            )}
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
        {src && logo ? (
          <LogoImg src={src} size={88} />
        ) : src ? (
          // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, already sized
          <img src={src} alt="" className="h-full w-full rounded-[14px] object-cover" />
        ) : (
          <div
            aria-hidden
            className={cn(
              'flex h-full w-full items-center justify-center rounded-[14px] text-2xl font-extrabold text-white',
              toneOf(name),
            )}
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
