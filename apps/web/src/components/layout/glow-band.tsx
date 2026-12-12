import { cn } from '@/lib/utils';

/**
 * Dark band on top of the search pages and bursaries, matching the home hero: deep green (`bg-hero`, lighter than the old near-black: owner 2026-12-12), pulled up
 * under the floating header. Plain colour: no glows or dot grid (owner, 2026-12-12).
 */
export function GlowBand({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('-mt-[var(--header-h)] bg-hero pt-[var(--header-h)] text-white', className)}>
      {children}
    </div>
  );
}
