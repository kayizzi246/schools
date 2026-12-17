import { BadgeCheck, Scale } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The photo's outline in a 510 x 477 box: two corners are cut out for the small cards. */
const SHAPE =
  'M14 0H269a14 14 0 0 1 14 14V48a14 14 0 0 0 14 14H496a14 14 0 0 1 14 14V463a14 14 0 0 1-14 14H215a14 14 0 0 1-14-14V280a14 14 0 0 0-14-14H14a14 14 0 0 1-14-14V14A14 14 0 0 1 14 0Z';

/**
 * Right half of the login and sign-up pages (desktop). The cards say what the site does; they hold no invented numbers.
 * Photo: Bill Wegener, Nakaseke, Uganda (Unsplash License), https://unsplash.com/photos/7MD4DR9jbP0.
 */
export function AuthShowcase({ className }: { className?: string }) {
  return (
    <aside
      aria-label="About the site"
      className={cn(
        'auth-showcase flex-col items-center justify-center overflow-hidden px-10 py-8',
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
          <image
            href="/images/auth-pupils.webp"
            width="510"
            height="477"
            preserveAspectRatio="xMidYMid slice"
            clipPath="url(#auth-photo)"
          />
        </svg>
        <div className="absolute top-0 right-0 flex h-[9.6%] w-[41.2%] items-center gap-2.5 rounded-[10px] bg-[#0a2116] px-3 text-white">
          <BadgeCheck className="size-5 shrink-0 text-[#ffc46e]" aria-hidden />
          <p className="truncate text-[14.5px] leading-tight font-medium">Checked by us</p>
        </div>
        <div className="absolute bottom-0 left-[3%] flex h-[41%] w-[33.2%] flex-col items-center justify-center rounded-[12px] bg-[#0a2116] px-2 text-center text-white">
          <span className="grid size-9 place-items-center rounded-full bg-white text-[#0a2116]">
            <Scale className="size-[18px]" aria-hidden />
          </span>
          <p className="mt-3 text-[14.5px]">Compare</p>
          <p className="text-[clamp(18px,1.5vw,25px)] leading-tight font-medium text-[#ffc46e]">3 schools</p>
          <p className="mt-1 text-[14px] text-white/85">side by side</p>
        </div>
      </div>
      <div className="auth-photo mt-9 w-[min(100%,440px)] text-white">
        <h2 className="text-[21.5px] leading-snug font-semibold text-white">
          Find the right school without the long trips
        </h2>
        <p className="mt-4 text-[17.5px] leading-relaxed text-pretty">
          See fees, facilities and photos of verified schools, colleges and universities in Uganda.
        </p>
        <p className="mt-2 text-[17.5px] leading-relaxed text-pretty">
          Do you run a school? List it for free and let parents find you.
        </p>
      </div>
      {/* Sign-up draws the page of a new school here; the photo and words make room (globals.css). */}
      <div id="auth-live" className="flex w-full justify-center empty:hidden" />
    </aside>
  );
}
