'use client';

import Link from 'next/link';
import { PenLine, Star } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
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
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, run } = useSubmit();

  if (done)
    return (
      <div>
        <FormAlert tone="success">{done}</FormAlert>
      </div>
    );
  if (loading) return <span className="block h-12" />; // keeps the place of the button
  if (!user)
    return (
      <Link href={`/login?next=${encodeURIComponent(path)}`} className={write}>
        <PenLine className="size-[18px]" aria-hidden /> Write a review
      </Link>
    );
  if (!open)
    return (
      <button type="button" className={write} onClick={() => setOpen(true)}>
        <PenLine className="size-[18px]" aria-hidden /> Write a review
      </button>
    );
  return (
    <form
      className="w-full space-y-3 rounded-[16px] border border-line bg-white p-4 text-left"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await run(() =>
          api<{ message: string }>('/reviews', {
            method: 'POST',
            json: { targetType, targetId, rating, comment: comment || undefined },
          }),
        );
        if (r) setDone(r.message);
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
        <Button type="submit" disabled={pending || !rating}>
          {pending ? 'Sending…' : 'Send review'}
        </Button>
        <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
