import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Stars({
  value,
  count,
  className,
  size = 'sm',
}: {
  value: number;
  count?: number;
  className?: string;
  size?: 'sm' | 'lg';
}) {
  const rounded = Math.round(value * 10) / 10;
  if (!count && count !== undefined)
    return <span className={cn('text-sm text-muted', className)}>No reviews yet</span>;
  return (
    <span
      role="img"
      className={cn('inline-flex items-center gap-1', className)}
      aria-label={`Rated ${rounded} out of 5${count !== undefined ? ` from ${count} reviews` : ''}`}
    >
      <Star className={cn('fill-orange text-orange', size === 'lg' ? 'size-5' : 'size-4')} aria-hidden />
      <span className={cn('font-semibold', size === 'lg' && 'text-lg')}>{rounded.toFixed(1)}</span>
      {count !== undefined && <span className="text-muted">({count})</span>}
    </span>
  );
}
