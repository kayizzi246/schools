import { cn } from '@/lib/utils';

/**
 * Soft green glow at the left and right edges of a dark band, drawn with plain radial gradients. (It used to be
 * blurred, drifting shapes: phones, iPhones especially, slowed down and sometimes left parts of the page blank.)
 * The parent needs `relative isolate overflow-hidden`.
 */
export function GlowBg({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 -z-10', className)}
      style={{
        backgroundImage:
          'radial-gradient(34% 60% at 0% 32%, rgba(34,163,90,.55) 0%, rgba(34,163,90,.18) 45%, transparent 75%),' +
          'radial-gradient(34% 60% at 100% 48%, rgba(34,163,90,.5) 0%, rgba(34,163,90,.16) 45%, transparent 75%)',
      }}
    />
  );
}
