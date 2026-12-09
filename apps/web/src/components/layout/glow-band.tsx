import { cn } from '@/lib/utils';

/**
 * Dark band on top of the search pages and bursaries, matching the home hero: warm near-black `#100e0f`, pulled up
 * under the floating header, with soft green glows at the left and right that drift slowly (still with reduced
 * motion) and a faint dot grid in the middle.
 */
export function GlowBand({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'relative isolate -mt-[var(--header-h)] overflow-hidden bg-[#100e0f] pt-[var(--header-h)] text-white',
        className,
      )}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span className="glow-blob absolute top-[0%] -left-[140px] h-[560px] w-[480px] rounded-full bg-[#22a35a] opacity-60 blur-[110px]" />
        <span className="glow-blob glow-blob-2 absolute top-[10%] -right-[140px] h-[560px] w-[480px] rounded-full bg-[#22a35a] opacity-55 blur-[110px]" />
        <span className="absolute inset-0 bg-[radial-gradient(circle,rgb(255_255_255/.07)_1px,transparent_1.4px)] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_45%,#000_30%,transparent_80%)] bg-[length:22px_22px]" />
      </div>
      {children}
    </div>
  );
}
