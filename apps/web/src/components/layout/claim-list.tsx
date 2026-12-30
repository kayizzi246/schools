import { cn } from '@/lib/utils';

/** The words for schools (owner, 2026-12-30): claim the page that is here already, or list a new one. */
export const CLAIM_LIST = 'Claim / List my school';

/** The same words designed: "Claim" in green on the orange stroke of the page headings. For light surfaces. */
export function ClaimList({ className }: { className?: string }) {
  return (
    <span className={cn('whitespace-nowrap', className)}>
      <span className="relative inline-block font-[900] tracking-[-0.02em] text-navy">
        Claim
        <svg
          aria-hidden
          viewBox="0 0 300 14"
          preserveAspectRatio="none"
          className="absolute inset-x-0 -bottom-[0.2em] h-[0.26em] w-full text-orange"
        >
          <path
            d="M3 9.5C60 3.5 150 1.8 297 6.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="font-[800] text-orange-text"> / </span>
      List my school
    </span>
  );
}
