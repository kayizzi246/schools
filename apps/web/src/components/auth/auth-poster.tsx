import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Thin hand-drawn wave. */
function Squiggle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 20" fill="none" aria-hidden className={className}>
      <path
        d="M2 12c8 0 8-8 16-8s8 12 16 12 8-12 16-12 8 12 16 12 8-12 16-12 8 12 16 12 8-8 14-8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
const Cross = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 20 20" aria-hidden className={cn('size-[0.26em]', className)}>
    <path d="M3 3l14 14M17 3L3 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);
const Diamond = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn('block size-[0.2em] rotate-45 border-[2px] border-current', className)} />
);

/**
 * Right half of the login and sign-up pages (desktop): a poster with very large type over an orange block,
 * small line drawings, tags and a "Search now" link. Everything is sized in em of the headline, so it scales as one.
 */
export function AuthPoster({ className }: { className?: string }) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://educationlisting.ug').replace(
    /^https?:\/\//,
    '',
  );
  return (
    <div className={cn('flex items-center justify-center bg-[#f6f7f9] px-10', className)}>
      <div className="w-fit">
        <div className="relative w-fit text-[clamp(56px,5.4vw,92px)] text-[#0f2418]">
          {/* Orange block behind the last three lines. */}
          <div className="absolute top-[1.12em] left-[2.05em] h-[4.25em] w-[3.15em] bg-orange">
            <p className="absolute right-[0.22em] bottom-[0.2em] left-[0.9em]">
              <span className="block text-[0.2em] leading-snug font-semibold text-on-orange">
                Verified schools and real fees, all in one place
              </span>
            </p>
          </div>

          {/* Line drawings. */}
          <Cross className="absolute top-[0.42em] left-[-0.55em]" />
          <Squiggle className="absolute top-[0.4em] right-[-0.1em] w-[1.35em] text-[#0f2418]" />
          <Cross className="absolute top-[1.0em] right-[-0.55em]" />
          <span aria-hidden className="absolute top-[1.62em] left-[4.3em] h-[2px] w-[0.55em] bg-current" />
          <Diamond className="absolute top-[1.53em] left-[5.05em]" />
          <Diamond className="absolute top-[4.55em] left-[-0.5em]" />
          <span aria-hidden className="absolute top-[4.68em] left-[0.85em] h-[2px] w-[0.4em] bg-current" />
          <Squiggle className="absolute top-[5.2em] left-[1.15em] w-[1em] text-[#0f2418]" />

          <h2 className="relative z-10 text-[1em] leading-[1.06] font-[900] tracking-[-0.02em] text-[#0f2418]">
            Find
            <br />
            Schools
            <br />
            And Compare
            <br />
            Fees
          </h2>

          {/* Site address, written upwards beside the block. */}
          <div className="absolute top-[5.35em] right-[-0.55em] w-0">
            <span className="block origin-top-left -rotate-90 text-[0.17em] font-semibold whitespace-nowrap">
              {site}
            </span>
          </div>
          <div className="h-[1.6em]" />
        </div>

        <div className="mt-10 flex items-end justify-between gap-6">
          <div>
            <span aria-hidden className="block h-3 w-28 bg-orange" />
            <p className="mt-4 text-[15px] text-ink">#nursery #primary #secondary #university</p>
          </div>
          <Link
            href="/search"
            className="group shrink-0 border-t-2 border-[#0f2418] pt-3 text-[20px] font-[800] text-[#0f2418]"
          >
            Search now{' '}
            <ChevronRight
              className="inline size-5 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        </div>
      </div>
    </div>
  );
}
