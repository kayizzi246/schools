'use client';

import { Pause, Play } from 'lucide-react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

/**
 * Pause and Resume on a line of Schools or Institutions (owner, 2026-12-30). A paused page is offline and keeps
 * everything; Resume puts it back as it was, so it needs no extra question.
 */
export function PauseListing({
  kind,
  listing,
  onChanged,
}: {
  kind: 'schools' | 'institutions';
  listing: { id: string; name: string; status: string };
  onChanged: () => void;
}) {
  const { pending, error, run } = useSubmit();
  const paused = listing.status === 'SUSPENDED';
  const text = paused ? 'Resume' : 'Pause';
  const Icon = paused ? Play : Pause;
  const change = async () => {
    const ok = await run(() =>
      api(`/admin/${kind}/${listing.id}/pause`, { method: 'POST', json: { on: !paused } }),
    );
    if (ok) onChanged();
  };
  return (
    <>
      <Button
        variant="outline"
        className="min-h-11 shrink-0"
        title={paused ? 'Put the page back' : 'Take the page offline for now'}
        disabled={pending}
        onClick={() => void change()}
      >
        <Icon className="size-4" aria-hidden /> {text}
        <span className="sr-only"> {listing.name}</span>
      </Button>
      {error && (
        <div className="order-last w-full">
          <FormAlert>{error}</FormAlert>
        </div>
      )}
    </>
  );
}
