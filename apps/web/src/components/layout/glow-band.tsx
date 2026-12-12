import { cn } from '@/lib/utils';

/**
 * Top band of the search pages, bursaries, For schools and How it works, pulled up under the floating header: black
 * and green like the home hero (`bg-hero`). Only the top band is dark; the page under it stays light (owner, 2026-12-12).
 */
export function GlowBand({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('-mt-[var(--header-h)] bg-hero pt-[var(--header-h)] text-white', className)}>
      {children}
    </div>
  );
}
