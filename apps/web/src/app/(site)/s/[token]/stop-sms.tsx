'use client';

import { BellOff, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

/** Behind the link in every news SMS: one tap and it is over. No login, no questions. */
export function StopSms({ token }: { token: string }) {
  const [page, setPage] = useState<{ hint: string; stopped: boolean } | 'wrong' | null>(null);
  const { pending, error, run } = useSubmit();
  useEffect(() => {
    api<{ hint: string; stopped: boolean }>(`/sms-stop/${encodeURIComponent(token)}`)
      .then(setPage)
      .catch(() => setPage('wrong'));
  }, [token]);

  return (
    <div className="container-page grid min-h-[55vh] place-items-center py-8">
      <div className="w-full max-w-md rounded-[22px] bg-[#eef6f0] p-6 text-center" aria-live="polite">
        {!page ? (
          <div role="status" aria-label="Loading" className="space-y-3">
            <div className="shimmer mx-auto size-16 rounded-full" />
            <div className="shimmer mx-auto h-7 w-3/4 rounded-full" />
            <div className="shimmer h-12 rounded-full" />
          </div>
        ) : (
          <>
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-white text-[#14532d]">
              {page !== 'wrong' && page.stopped ? (
                <Check className="size-8" strokeWidth={2.5} aria-hidden />
              ) : (
                <BellOff className="size-8" strokeWidth={1.75} aria-hidden />
              )}
            </span>
            <h1 className="mt-4 text-[27px] leading-tight font-[900] tracking-[-0.03em] text-ink">
              {page === 'wrong'
                ? 'This link is not right'
                : page.stopped
                  ? 'Done. No more SMS'
                  : 'Stop our SMS?'}
            </h1>
            <p className="mt-2 text-[16px] text-ink">
              {page === 'wrong'
                ? 'Open the link in the SMS again.'
                : page.stopped
                  ? `${page.hint} gets no more news from us.`
                  : `We send no more news to ${page.hint}.`}
            </p>
            {page !== 'wrong' && !page.stopped && (
              <div className="mt-5 space-y-3">
                <FormAlert>{error}</FormAlert>
                <Button
                  variant="navy"
                  className="min-h-13 w-full rounded-full text-[17px]"
                  disabled={pending}
                  onClick={async () => {
                    if (await run(() => api(`/sms-stop/${encodeURIComponent(token)}`, { method: 'POST' })))
                      setPage({ ...page, stopped: true });
                  }}
                >
                  {pending ? 'One moment…' : 'Yes, stop'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
