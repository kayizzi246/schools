import { Star } from 'lucide-react';
import { Stars } from '@/components/ui/stars';
import { date } from '@/lib/format';
import { ReviewForm } from './review-form';

export interface ReviewsData {
  items: { id: string; rating: number; comment: string | null; createdAt: string; author: string }[];
  breakdown: Record<string, number>;
}

export function Reviews({
  data,
  avg,
  count,
  targetType,
  targetId,
}: {
  data: ReviewsData;
  avg: number;
  count: number;
  targetType: 'SCHOOL' | 'INSTITUTION' | 'MATERIAL';
  targetId: string;
}) {
  const max = Math.max(1, ...Object.values(data.breakdown));
  return (
    <div className="grid gap-6 md:grid-cols-[220px_1fr]">
      <div>
        <Stars value={avg} count={count} size="lg" />
        <ul className="mt-3 space-y-1.5" aria-label="Rating breakdown">
          {[5, 4, 3, 2, 1].map((n) => (
            <li key={n} className="flex items-center gap-2 text-sm">
              <span className="inline-flex w-8 items-center gap-0.5">
                {n}
                <Star className="size-3 fill-muted text-muted" aria-hidden />
              </span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                <span
                  className="block h-full rounded-full bg-orange"
                  style={{ width: `${((data.breakdown[n] ?? 0) / max) * 100}%` }}
                />
              </span>
              <span className="w-6 text-right text-muted">{data.breakdown[n] ?? 0}</span>
            </li>
          ))}
        </ul>
        <ReviewForm targetType={targetType} targetId={targetId} />
      </div>
      <ul className="space-y-4">
        {data.items.length === 0 && (
          <li className="text-muted">No reviews yet. Be the first to share your experience.</li>
        )}
        {data.items.map((r) => (
          <li key={r.id} className="border-b border-line pb-4 last:border-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{r.author}</span>
              <span className="text-sm text-muted">{date(r.createdAt)}</span>
            </div>
            <span role="img" className="mt-1 flex gap-0.5" aria-label={`${r.rating} out of 5`}>
              {Array.from({ length: 5 }, (_, i) => (
                <Star
                  key={i}
                  className={i < r.rating ? 'size-4 fill-orange text-orange' : 'size-4 text-line'}
                  aria-hidden
                />
              ))}
            </span>
            {r.comment && <p className="mt-2">{r.comment}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
