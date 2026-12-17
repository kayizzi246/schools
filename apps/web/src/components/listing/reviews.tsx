import { Star } from 'lucide-react';
import { Stars } from '@/components/ui/stars';
import { ReviewForm } from './review-form';
import { ReviewsModal } from './reviews-modal';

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
  name,
}: {
  data: ReviewsData;
  avg: number;
  count: number;
  targetType: 'SCHOOL' | 'INSTITUTION' | 'MATERIAL';
  targetId: string;
  name?: string;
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
      </div>
      {/* The reviews themselves open in a pop-up; the page keeps only the summary. */}
      <div className="flex flex-col items-start justify-center gap-3 rounded-[18px] border border-line bg-white p-4">
        {data.items.length ? (
          <>
            <p className="text-[17.5px] font-semibold text-ink">See what parents and students say.</p>
            <ReviewsModal items={data.items} count={count || data.items.length} name={name} />
          </>
        ) : (
          <p className="text-muted">No reviews yet. Be the first to share your experience.</p>
        )}
        <ReviewForm targetType={targetType} targetId={targetId} />
      </div>
    </div>
  );
}
