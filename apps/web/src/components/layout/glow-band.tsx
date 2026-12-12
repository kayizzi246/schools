import { cn } from '@/lib/utils';
import { GlowBg } from './glow-bg';

/**
 * Dark band on top of the search pages and bursaries, matching the home hero: deep green (`bg-hero`, lighter than the old near-black: owner 2026-12-12), pulled up
 * under the floating header, with soft green glows at the left and right (plain gradients). No dot grid (owner, 2026-12-12).
 */
export function GlowBand({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'relative isolate -mt-[var(--header-h)] overflow-hidden bg-hero pt-[var(--header-h)] text-white',
        className,
      )}
    >
      <GlowBg />
      {children}
    </div>
  );
}
