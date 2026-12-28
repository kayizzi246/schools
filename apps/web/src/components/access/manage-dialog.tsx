'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Check, School, X } from 'lucide-react';
import { useState } from 'react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Manageable } from './manage-button';
import { takeOn } from './take-on';

/** Pick the school (when the number is on more than one), type the SMS code, and the dashboard opens. */
export function ManageDialog({
  list,
  first,
  onClose,
}: {
  list: Manageable[];
  first?: string;
  onClose: () => void;
}) {
  const [id, setId] = useState(first ?? (list.length === 1 ? list[0]!.id : ''));
  const [masked, setMasked] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const { pending, error, run } = useSubmit();
  const pick = list.find((l) => l.id === id);

  const send = async () => {
    const r = await run(() => api<{ masked: string }>('/me/manage/code', { method: 'POST' }));
    if (r) setMasked(r.masked);
  };
  // A new role and a new dashboard: load everything fresh.
  const enter = () => (window.location.href = `/dashboard/${pick!.kind}`);
  /** A code typed in minutes ago (sign-up, login) is enough. */
  const yes = async () => {
    const r = await run(() => takeOn(pick!));
    if (r === 'done') enter();
    else if (r === 'code') await send();
  };
  const finish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pick) return;
    if (await run(() => takeOn(pick, code))) enter();
  };

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#05170f]/60 backdrop-blur-[6px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[61] max-h-[94dvh] overflow-y-auto rounded-t-[26px] bg-white p-4 text-ink outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(440px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[26px] sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-[23px] leading-tight font-extrabold tracking-tight">
              {masked
                ? 'Type the code'
                : list.length > 1 && !first
                  ? 'Which one is yours?'
                  : 'Is this yours?'}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-page hover:bg-line"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <div className="empty:hidden [&:not(:empty)]:mt-3">
            <FormAlert>{error}</FormAlert>
          </div>

          {!masked ? (
            <>
              <ul className="mt-4 space-y-2">
                {(first && pick ? [pick] : list).map((l) => (
                  <li key={l.id}>
                    <button
                      type="button"
                      aria-pressed={l.id === id}
                      onClick={() => setId(l.id)}
                      className={cn(
                        'flex w-full cursor-pointer items-center gap-3 rounded-[16px] p-3 text-left ring-2',
                        l.id === id ? 'bg-[#eef6f0] ring-navy' : 'bg-page ring-transparent hover:ring-line',
                      )}
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-white text-navy">
                        <School className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold break-words">{l.name}</span>
                        <span className="block text-[14px] text-muted">{l.district}</span>
                      </span>
                      {l.id === id && <Check className="size-5 shrink-0 text-navy" aria-hidden />}
                    </button>
                  </li>
                ))}
              </ul>
              <Button
                className="mt-4 min-h-13 w-full rounded-full text-[17px]"
                disabled={!pick || pending}
                onClick={() => void yes()}
              >
                {pending ? 'One moment…' : 'Yes, open it'}
              </Button>
            </>
          ) : (
            <form onSubmit={finish} className="mt-1">
              <p className="text-[15.5px] text-muted">
                Sent to <strong className="text-ink">{masked}</strong>
              </p>
              <Input
                aria-label="Code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                maxLength={6}
                className="mt-4 min-h-14 text-center text-[23px] font-bold tracking-[0.4em]"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Button
                type="submit"
                className="mt-4 min-h-13 w-full rounded-full text-[17px]"
                disabled={pending || code.length !== 6}
              >
                {pending ? 'Opening…' : 'Open my dashboard'}
              </Button>
              <button
                type="button"
                onClick={() => void send()}
                disabled={pending}
                className="mt-2 min-h-11 w-full cursor-pointer text-[15px] font-semibold text-navy hover:underline"
              >
                Send again
              </button>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
