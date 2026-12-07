import { cn } from '@/lib/utils';

/** Glassy sphere used as decoration on the home page (pure CSS, hidden from screen readers). */
export function Bubble({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute rounded-full',
        'bg-[radial-gradient(circle_at_30%_28%,#ffffff_0%,rgba(255,255,255,.75)_14%,rgba(220,226,240,.35)_42%,rgba(9,30,108,.18)_78%,rgba(9,30,108,.32)_100%)]',
        'shadow-[inset_-6px_-10px_18px_rgba(9,30,108,.18),0_18px_30px_-14px_rgba(9,30,108,.35)] ring-1 ring-white/60',
        className,
      )}
    />
  );
}

/** Thin hand-drawn loop line used behind cards. */
export function Swirl({ className, stroke = 'currentColor' }: { className?: string; stroke?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 240 160"
      fill="none"
      className={cn('pointer-events-none absolute', className)}
    >
      <path
        d="M4 120C40 70 120 20 190 40c40 12 46 60 8 78-44 20-96-10-90-54C114 18 170 4 236 30"
        stroke={stroke}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
