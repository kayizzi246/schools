import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Shown when a listing has no photo yet: soft gradient with initials. */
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
    // eslint-disable-next-line @next/next/no-img-element -- images come from S3/R2 variants already sized by the image worker
    return (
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
        'flex h-full w-full items-center justify-center bg-gradient-to-br from-[#c9d6e3] to-[#e8eef5] font-display text-3xl font-bold text-navy/40',
        className,
      )}
      aria-hidden
    >
      {initials(alt)}
    </div>
  );
}
