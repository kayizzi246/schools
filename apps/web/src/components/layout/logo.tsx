import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * The site logo is the owner's logo picture exactly as given (owner, 2026-12-22): emblem, "Schoolsportalug" and the
 * slogan "All schools information in one place". Files are cut by scripts/make-logo.cjs from
 * assets-src/logo-original.jpg (see-through background).
 */

/** The emblem only (cap, book, magnifier): just for spaces too small for the whole logo, like the folded menu. */
export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small static file; images are unoptimized here
    <img
      src="/images/logo-mark.webp"
      alt=""
      width={304}
      height={192}
      className={cn('h-8 w-auto shrink-0', className)}
    />
  );
}

/**
 * The whole logo picture, linking home. `dark` = on a white surface. On green surfaces (`dark` false) the picture
 * sits on a white card, because its dark green lettering does not show on green. `white` = the all-white logo
 * (logo-full-white.webp, no card) for green surfaces, like the footer (owner, 2026-12-22).
 * `className` goes on the link (margins, show/hide); `height` sizes the picture.
 */
export function Logo({
  className,
  dark = false,
  white = false,
  height = 'h-12',
}: {
  className?: string;
  dark?: boolean;
  white?: boolean;
  height?: string;
}) {
  return (
    <Link
      href="/"
      className={cn(
        'inline-flex shrink-0 items-center',
        !dark && !white && 'rounded-[10px] bg-white px-1.5 py-1',
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small static file; images are unoptimized here */}
      <img
        src={white ? '/images/logo-full-white.webp' : '/images/logo-full.webp'}
        alt="SchoolsPortal UG, all schools information in one place. Home"
        width={720}
        height={404}
        className={cn('w-auto max-w-none', height)}
      />
    </Link>
  );
}
