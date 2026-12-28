import {
  BadgeCheck,
  BookOpen,
  GraduationCap,
  HandCoins,
  MapPin,
  MessageCircle,
  Scale,
  Star,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/** The photo's outline in a 510 x 477 box: two corners are cut out for the small cards. */
const SHAPE =
  'M14 0H269a14 14 0 0 1 14 14V48a14 14 0 0 0 14 14H496a14 14 0 0 1 14 14V463a14 14 0 0 1-14 14H215a14 14 0 0 1-14-14V280a14 14 0 0 0-14-14H14a14 14 0 0 1-14-14V14A14 14 0 0 1 14 0Z';

/** What the site has, as chips that glide past without end. */
const CHIPS: [LucideIcon, string][] = [
  [BadgeCheck, 'Verified schools'],
  [Wallet, 'Real fees'],
  [Star, 'Parent reviews'],
  [MapPin, 'Near you'],
  [GraduationCap, 'Universities'],
  [HandCoins, 'Bursaries'],
  [BookOpen, 'Past papers'],
  [MessageCircle, 'Direct contact'],
];

/**
 * Right half of the login and sign-up pages (desktop). The cards say what the site does; they hold no invented numbers.
 * It moves all the time, slowly (owner, 2026-12-28): the photo breathes, the cards float, the chips glide (globals.css:
 * sc-*). The chips stop under the pointer; everything stands still with "reduce motion".
 * Photo: Bill Wegener, Nakaseke, Uganda (Unsplash License), https://unsplash.com/photos/7MD4DR9jbP0.
 */
export function AuthShowcase({ className }: { className?: string }) {
  return (
    <aside
      aria-label="About the site"
      className={cn(
        'auth-showcase bg-hero flex-col items-center justify-center overflow-hidden px-8 py-6',
        className,
      )}
    >
      {/* Narrower on low screens, so the words under it always fit. */}
      <div className="auth-photo relative w-[min(100%,540px,58vh)]">
        <svg
          viewBox="0 0 510 477"
          role="img"
          aria-label="Smiling pupils at a school window"
          className="w-full"
        >
          <clipPath id="auth-photo">
            <path d={SHAPE} />
          </clipPath>
          <g clipPath="url(#auth-photo)">
            <image
              className="sc-photo"
              href="/images/auth-pupils.webp"
              width="510"
              height="477"
              preserveAspectRatio="xMidYMid slice"
            />
          </g>
        </svg>
        <div className="sc-float absolute top-0 right-0 flex h-[9.6%] w-[41.2%] items-center gap-2.5 rounded-[10px] bg-[#0a2116] px-3 text-white">
          <BadgeCheck className="size-5 shrink-0 text-[#ffc46e]" aria-hidden />
          <p className="truncate text-[13px] leading-tight font-semibold">Checked by us</p>
        </div>
        <div className="sc-float sc-late absolute bottom-0 left-[3%] flex h-[41%] w-[33.2%] flex-col items-center justify-center rounded-[12px] bg-[#0a2116] px-2 text-center text-white">
          <span className="sc-scale grid size-9 place-items-center rounded-full bg-white text-[#0a2116]">
            <Scale className="size-[18px]" aria-hidden />
          </span>
          <p className="mt-2.5 text-[12.5px]">Compare</p>
          <p className="text-[clamp(15px,1.2vw,19px)] leading-tight font-bold text-[#ffc46e]">3 schools</p>
          <p className="mt-0.5 text-[12.5px] text-white/85">side by side</p>
        </div>
      </div>
      <div className="auth-photo mt-6 w-[min(100%,540px,58vh)] text-white">
        <h2 className="text-[18px] leading-snug font-bold tracking-[-0.01em] text-white">
          Find the right school, without the long trips
        </h2>
        <p className="mt-1 text-[14.5px] leading-relaxed text-white/85">Run a school? List it free.</p>
        <div aria-hidden className="sc-window mt-5">
          {/* The same chips twice, so the loop has no seam. */}
          <div className="sc-track">
            {[...CHIPS, ...CHIPS].map(([Icon, text], i) => (
              <span
                key={i}
                className="mr-2.5 inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap"
              >
                <Icon className="size-4 text-[#ffc46e]" /> {text}
              </span>
            ))}
          </div>
        </div>
      </div>
      {/* Sign-up draws the page of a new school here; the photo and words make room (globals.css). */}
      <div id="auth-live" className="flex w-full justify-center empty:hidden" />
    </aside>
  );
}
