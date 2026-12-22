import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * The emblem of the owner's logo (cap, open book, magnifier on a school; owner, 2026-12-22), see-through background.
 * Its dark green parts do not show on green, so on green surfaces (`onGreen`) it sits on a small white tile.
 * Files are made by scripts/make-logo.cjs from assets-src/logo-original.jpg.
 */
export function LogoMark({ className, onGreen = false }: { className?: string; onGreen?: boolean }) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element -- small static file; images are unoptimized here
    <img
      src="/images/logo-mark.png"
      alt=""
      width={304}
      height={192}
      className={cn('h-8 w-auto shrink-0', className)}
    />
  );
  if (!onGreen) return img;
  return (
    <span aria-hidden className="inline-flex shrink-0 rounded-[9px] bg-white px-1 py-0.5">
      {img}
    </span>
  );
}

/**
 * Emblem + name. `dark` = on a white surface (green name), else on green (white name).
 * `full` = the whole logo picture (emblem, name and slogan): white surfaces only, at 140px wide or more.
 */
export function Logo({
  className,
  dark = false,
  full = false,
  mark = true,
}: {
  className?: string;
  dark?: boolean;
  full?: boolean;
  mark?: boolean;
}) {
  if (full) {
    return (
      <Link href="/" className={cn('inline-block', className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small static file; images are unoptimized here */}
        <img
          src="/images/logo-full.png"
          alt="SchoolsPortal UG, all schools information in one place. Home"
          width={720}
          height={404}
          className="h-auto w-full"
        />
      </Link>
    );
  }
  return (
    <Link
      href="/"
      className={cn(
        'inline-flex items-center gap-2 font-heading text-lg font-[900] tracking-[0.03em] md:text-xl',
        dark ? 'text-navy' : 'text-white',
        className,
      )}
    >
      {mark && <LogoMark onGreen={!dark} className={dark ? 'h-[1.9em]' : 'h-[1.5em]'} />}
      <span>
        SCHOOLS<span className={dark ? 'text-orange-text' : 'text-orange'}>PORTAL UG</span>
      </span>
      <span className="sr-only">, home</span>
    </Link>
  );
}
