'use client';

import { PenLine, Star } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PhoneDialog } from '@/components/access/phone-dialog';
import { useAuth } from '@/components/auth-provider';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Label, Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const write =
  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-orange px-6 text-[16px] font-bold text-on-orange transition-transform hover:bg-orange-hover focus-visible:ring-4 focus-visible:ring-orange/50 focus-visible:outline-none active:scale-[.98] max-[380px]:w-full';

export function ReviewForm({
  targetType,
  targetId,
}: {
  targetType: 'SCHOOL' | 'INSTITUTION' | 'MATERIAL';
  targetId: string;
}) {
  const { user, loading } = useAuth();
  /** No account yet: phone and SMS code in a pop-up, then the review is sent (owner, 2026-12-30). */
  const [asking, setAsking] = useState(false);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, run } = useSubmit();
  const router = useRouter();
  /** "Rate it" elsewhere leads to …#rate: down to this part, with the stars open (owner, 2026-12-30). */
  useEffect(() => {
    if (targetType === 'MATERIAL') return;
    let stop = () => {};
    const go = () => {
      if (window.location.hash !== '#rate') return;
      stop();
      setOpen(true);
      stop = keepInView(document.getElementById('reviews'));
    };
    go();
    window.addEventListener('hashchange', go);
    return () => {
      stop();
      window.removeEventListener('hashchange', go);
    };
  }, [targetType]);

  if (done) return <FormAlert tone="success">{done}</FormAlert>;
  if (loading && !open) return <div className="h-12" />; // keeps the place of the button
  if (!open)
    return (
      <button type="button" className={write} onClick={() => setOpen(true)}>
        <PenLine className="size-[18px]" aria-hidden /> Write a review
      </button>
    );
  const send = async () => {
    const r = await run(() =>
      api<{ message: string }>('/reviews', {
        method: 'POST',
        json: { targetType, targetId, rating, comment: comment || undefined },
      }),
    );
    if (!r) return;
    setDone(r.message);
    router.refresh(); // the new stars and the review itself
  };
  return (
    <>
      <form
        className="w-full space-y-3 rounded-[16px] border border-line bg-white p-4 text-left"
        onSubmit={(e) => {
          e.preventDefault();
          if (user) void send();
          else setAsking(true);
        }}
      >
        <FormAlert>{error}</FormAlert>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Your rating</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer">
                <input
                  type="radio"
                  name="rating"
                  value={n}
                  className="peer sr-only"
                  checked={rating === n}
                  onChange={() => setRating(n)}
                />
                <Star
                  className={cn(
                    'size-11 p-1.5 peer-focus-visible:outline-2 peer-focus-visible:outline-orange',
                    n <= rating ? 'fill-orange text-orange' : 'text-[#8a97a5]',
                  )}
                  aria-hidden
                />
                <span className="sr-only">
                  {n} star{n > 1 ? 's' : ''}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <Label htmlFor="review-comment">Comment (optional)</Label>
          <Textarea
            id="review-comment"
            rows={3}
            maxLength={2000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending || loading || !rating}>
            {pending ? 'Sending…' : 'Send review'}
          </Button>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
        </div>
      </form>
      <PhoneDialog
        open={asking}
        why="We text you a code. Then your review goes live."
        onClose={() => setAsking(false)}
        onDone={() => {
          setAsking(false);
          void send();
        }}
      />
    </>
  );
}

/**
 * Scrolls to the part and stays there while pictures and the map above it still load and push it down. It lets go as
 * soon as the visitor scrolls, or after three seconds.
 */
function keepInView(part: Element | null): () => void {
  if (!part) return () => {};
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = (behavior: ScrollBehavior) => part.scrollIntoView({ block: 'start', behavior });
  let ro: ResizeObserver | null = null;
  const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
  const stop = () => {
    ro?.disconnect();
    window.clearTimeout(first);
    window.clearTimeout(last);
    for (const e of events) window.removeEventListener(e, stop);
  };
  // After the page's own scroll to the top.
  const first = window.setTimeout(() => {
    go(calm ? 'auto' : 'smooth');
    let height = document.body.scrollHeight;
    ro = new ResizeObserver(() => {
      if (document.body.scrollHeight === height) return;
      height = document.body.scrollHeight;
      go('auto');
    });
    ro.observe(document.body);
  }, 150);
  const last = window.setTimeout(stop, 3000);
  for (const e of events) window.addEventListener(e, stop, { passive: true });
  return stop;
}
