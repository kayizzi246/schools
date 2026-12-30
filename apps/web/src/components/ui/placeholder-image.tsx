import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Deep colours, white letters on each at least 4.5:1. */
const TONES = [
  'bg-[linear-gradient(140deg,#1b6b3b,#14532d)]',
  'bg-[linear-gradient(140deg,#2563eb,#1e3a8a)]',
  'bg-[linear-gradient(140deg,#b25a00,#8a4200)]',
  'bg-[linear-gradient(140deg,#7c3aed,#4c1d95)]',
  'bg-[linear-gradient(140deg,#be185d,#831843)]',
  'bg-[linear-gradient(140deg,#0f766e,#134e4a)]',
  'bg-[linear-gradient(140deg,#b91c1c,#7f1d1d)]',
  'bg-[linear-gradient(140deg,#0e7490,#164e63)]',
  'bg-[linear-gradient(140deg,#4d7c0f,#365314)]',
  'bg-[linear-gradient(140deg,#a21caf,#701a75)]',
];

/** The colour of a name without a picture: always the same one for the same school (owner, 2026-12-30). */
export function toneOf(name: string) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return TONES[((h ^ (h >>> 15)) >>> 0) % TONES.length]!;
}

/** The picture of a listing; without one, its first letters on a colour of its own. */
export function ImageOrPlaceholder({
  src,
  alt,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- storage URLs already sized by the image worker / short-lived signed URLs
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={cn('h-full w-full object-cover', className)}
      />
    );
  }
  return (
    <div
      className={cn(
        'flex h-full w-full items-center justify-center font-display text-3xl font-extrabold tracking-wide text-white',
        toneOf(alt),
        className,
      )}
      aria-hidden
    >
      {initials(alt)}
    </div>
  );
}
