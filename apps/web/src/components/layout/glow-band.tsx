import { cn } from '@/lib/utils';
import { GlowBg } from './glow-bg';

/**
 * Dark band on top of the search pages and bursaries, matching the home hero: deep green (`bg-hero`, lighter than the old near-black: owner 2026-12-12), pulled up
 * under the floating header, with soft green glows at the left and right (plain gradients) and a faint dot grid in
 * the middle.
 */
export function GlowBand({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'relative isolate -mt-[var(--header-h)] overflow-hidden bg-hero pt-[var(--header-h)] text-white',
        className,
      )}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span className="absolute inset-0 bg-[radial-gradient(circle,rgb(255_255_255/.07)_1px,transparent_1.4px)] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_45%,#000_30%,transparent_80%)] bg-[length:22px_22px]" />
      </div>
      <GlowBg />
      {children}
    </div>
  );
}
