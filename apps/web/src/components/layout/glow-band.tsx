import { cn } from '@/lib/utils';

/**
 * White band with soft drifting light (home hero, search pages, bursaries): a green glow low on the left, an orange
 * one high on the right and a mint one in the middle, a faint dot grid that fades out towards the edges, and a fade
 * into the page grey at the bottom. The lights drift slowly; they stand still with reduced motion.
 */
export function GlowBand({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('relative isolate overflow-hidden bg-white text-ink', className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span className="glow-blob absolute -bottom-40 -left-32 size-[520px] rounded-full bg-[#4ade80]/30 blur-[90px]" />
        <span className="glow-blob glow-blob-2 absolute -top-44 -right-24 size-[480px] rounded-full bg-[#f39c32]/25 blur-[90px]" />
        <span className="glow-blob glow-blob-3 absolute top-1/3 left-1/2 size-[420px] -translate-x-1/2 rounded-full bg-[#bbf7d0]/45 blur-[100px]" />
        <span className="absolute inset-0 bg-[radial-gradient(circle,rgb(14_121_17/.13)_1px,transparent_1.4px)] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,#000_30%,transparent_80%)] bg-[length:22px_22px]" />
        <span className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-page" />
      </div>
      {children}
    </div>
  );
}
