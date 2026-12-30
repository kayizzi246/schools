import { API_URL } from '@/lib/api';
import { cn } from '@/lib/utils';

const WIDTHS = [64, 96, 128, 192, 256];

/**
 * A listing's logo, whole and sharp (owner, 2026-12-30): the API sends it at the size it is shown, so the browser does
 * not have to squeeze a 512 px picture into a small box, which makes it soft.
 */
export function LogoImg({
  src,
  size,
  className,
  lazy = false,
}: {
  src: string;
  /** How wide it stands on the page, in px. */
  size: number;
  className?: string;
  lazy?: boolean;
}) {
  const key = /\/((?:schools|institutions)\/[\w-]+\/logo\/[\w-]+\.(?:webp|png|jpe?g))$/i.exec(src)?.[1];
  const at = (w: number) => `${API_URL}/logo/${w}/${key}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the API makes the sizes
    <img
      src={key ? at(128) : src}
      {...(key && { srcSet: WIDTHS.map((w) => `${at(w)} ${w}w`).join(', '), sizes: `${size}px` })}
      alt=""
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      className={cn('h-full w-full object-contain', className)}
    />
  );
}
