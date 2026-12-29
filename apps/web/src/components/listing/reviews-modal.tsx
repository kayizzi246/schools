'use client';

import { useRef } from 'react';
import { MessageSquareText, Star, X } from 'lucide-react';
import { date } from '@/lib/format';
import type { ReviewsData } from './reviews';

/** "Read all reviews": the list opens in a pop-up instead of filling the page. */
export function ReviewsModal({
  items,
  count,
  name,
}: {
  items: ReviewsData['items'];
  count: number;
  name?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-navy px-6 text-[16px] max-[380px]:w-full font-semibold text-white transition-[transform,opacity] duration-200 hover:opacity-90 active:scale-[.97]"
      >
        <MessageSquareText className="size-4" aria-hidden />
        Read all {count} {count === 1 ? 'review' : 'reviews'}
      </button>

      <dialog
        ref={ref}
        aria-labelledby="reviews-modal-title"
        onClick={(e) => {
          // A click on the dim backdrop (the dialog itself, outside the panel) closes it.
          if (e.target === ref.current) close();
        }}
        className="m-auto max-h-[85dvh] w-[min(640px,calc(100vw-24px))] overflow-hidden rounded-[22px] border border-line bg-white p-0 text-ink backdrop:bg-[#0a0a0a]/45 backdrop:backdrop-blur-[3px] open:animate-[review-pop_180ms_cubic-bezier(0.23,1,0.32,1)]"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <h2 id="reviews-modal-title" className="text-[20px] font-extrabold">
              {name ? `Reviews of ${name}` : 'Reviews'}
              <span className="ml-2 text-[16px] font-semibold text-muted">{count}</span>
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-page hover:text-ink"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <ul className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">
            {items.length === 0 && <li className="text-muted">No reviews yet.</li>}
            {items.map((r) => (
              <li key={r.id} className="border-b border-line pb-3 last:border-0 last:pb-0">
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
                {r.comment && <p className="mt-2 leading-relaxed">{r.comment}</p>}
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
