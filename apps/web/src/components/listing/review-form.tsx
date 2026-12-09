'use client';

import Link from 'next/link';
import { Star } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth-provider';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Label, Textarea } from '@/components/ui/input';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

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
      <div className="mt-4">
        <FormAlert tone="success">{done}</FormAlert>
      </div>
    );
  if (loading) return null;
  if (!user)
    return (
      <Link
        href={`/login?next=${encodeURIComponent(path)}`}
        className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-navy hover:underline"
      >
        Log in to write a review
      </Link>
    );
  if (!open)
    return (
      <Button variant="outline" size="sm" className="mt-4" onClick={() => setOpen(true)}>
        Write a review
      </Button>
    );
  return (
    <form
      className="mt-4 space-y-3"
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
                  'size-7 peer-focus-visible:outline-2 peer-focus-visible:outline-orange',
                  n <= rating ? 'fill-orange text-orange' : 'text-line',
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
      <Button type="submit" size="sm" disabled={pending || !rating}>
        {pending ? 'Sending…' : 'Submit review'}
      </Button>
    </form>
  );
}
