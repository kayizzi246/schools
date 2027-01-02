import { Star } from 'lucide-react';
import { date } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ReviewForm } from './review-form';
import { ReviewsModal } from './reviews-modal';

export interface ReviewsData {
  items: { id: string; rating: number; comment: string | null; createdAt: string; author: string }[];
  breakdown: Record<string, number>;
}

/** Five stars, filled up to the rating (halves too). Only for the eye: the number stands beside it. */
function StarRow({ value, className = 'size-5' }: { value: number; className?: string }) {
  const row = (tone: string) =>
    [1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn('shrink-0', className, tone)} strokeWidth={0} />);
  return (
    <span aria-hidden className="relative inline-flex">
      {row('fill-[#cfd8d2]')}
      <span
        className="absolute inset-y-0 left-0 flex overflow-hidden"
        style={{ width: `${Math.min(100, (value / 5) * 100)}%` }}
      >
        {row('fill-orange')}
      </span>
    </span>
  );
}

/**
 * The reviews of a page (owner, 2026-12-29). None yet: one friendly card with a button, no row of zeros. Otherwise the
 * rating with its bars, the two newest reviews, and all of them in a pop-up.
 */
export function Reviews({
  data,
  avg,
  count,
  targetType,
  targetId,
  name,
}: {
  data: ReviewsData;
  avg: number;
  count: number;
  targetType: 'SCHOOL' | 'INSTITUTION' | 'MATERIAL';
  targetId: string;
  name?: string;
}) {
  const form = <ReviewForm targetType={targetType} targetId={targetId} />;
  const total = Object.values(data.breakdown).reduce((a, b) => a + b, 0);
  if (!count && !data.items.length)
    return (
      <div className="flex flex-col items-center rounded-[18px] bg-[#eef6f0] px-4 py-7 text-center sm:py-6">
        <span className="flex rounded-full bg-white px-4 py-2.5">
          <StarRow value={0} className="size-6" />
        </span>
        <p className="mt-4 text-[20px] leading-tight font-extrabold tracking-[-0.01em] text-ink">
          No reviews yet
        </p>
        <p className="mt-1 text-[15.5px] text-muted">
          {targetType === 'MATERIAL'
            ? 'Used it? Tell others how it is.'
            : 'Know it well? Tell other parents.'}
        </p>
        <div className="mt-4 flex w-full justify-center">{form}</div>
      </div>
    );
  return (
    <div className="space-y-3">
      <div className="grid gap-4 rounded-[18px] bg-[#eef6f0] p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-7 sm:p-5">
        <div className="flex items-center gap-4 sm:flex-col sm:gap-1.5 sm:px-3">
          <p className="text-[46px] leading-none font-[900] tracking-[-0.04em] text-[#14532d] tabular-nums">
            {avg.toFixed(1)}
            <span className="sr-only"> out of 5</span>
          </p>
          <div className="sm:text-center">
            <StarRow value={avg} />
            <p className="text-[14.5px] text-ink">
              {count} {count === 1 ? 'review' : 'reviews'}
            </p>
          </div>
        </div>
        <ul className="space-y-1.5 max-sm:hidden" aria-label="Rating breakdown">
          {[5, 4, 3, 2, 1].map((n) => {
            const got = data.breakdown[n] ?? 0;
            return (
              <li key={n} className="flex items-center gap-2.5 text-[14.5px] text-ink tabular-nums">
                <span className="inline-flex w-7 items-center gap-1 font-semibold">
                  {n}
                  <Star className="size-3.5 fill-orange" strokeWidth={0} aria-hidden />
                  <span className="sr-only">stars</span>
                </span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-white">
                  <span
                    className="block h-full rounded-full bg-orange"
                    style={{ width: `${total ? (got / total) * 100 : 0}%` }}
                  />
                </span>
                <span className="w-6 text-right">{got}</span>
              </li>
            );
          })}
        </ul>
      </div>

      {data.items.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.items.slice(0, 2).map((r, i) => (
            <li
              key={r.id}
              className={cn(
                'flex min-w-0 flex-col rounded-[16px] bg-page p-4 only:sm:col-span-2',
                i > 0 && 'max-sm:hidden',
              )}
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-[#14532d] text-[16px] font-bold text-white"
                >
                  {r.author.trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-bold text-ink">{r.author}</span>
                  <span className="block text-[13.5px] text-muted">{date(r.createdAt)}</span>
                </span>
                <span role="img" aria-label={`${r.rating} out of 5`} className="ml-auto shrink-0">
                  <StarRow value={r.rating} className="size-4" />
                </span>
              </div>
              {r.comment && (
                <p className="mt-3 line-clamp-3 text-[15.5px] leading-relaxed break-words text-ink">
                  {r.comment}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-start gap-2.5">
        {data.items.length > 1 && (
          <ReviewsModal items={data.items} count={count || data.items.length} name={name} />
        )}
        {form}
      </div>
    </div>
  );
}
