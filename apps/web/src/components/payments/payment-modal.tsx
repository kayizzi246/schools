'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Loader2, X, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

export interface Checkout {
  redirectUrl: string;
  merchantRef: string;
}

type Step = 'pay' | 'done' | 'failed';

/**
 * Every payment in a pop-up (owner, 2026-12-14): the Pesapal page (Mobile Money or card) opens in a frame inside
 * this window, never as a new page. The window checks the order every few seconds and as soon as the return page
 * inside the frame reports back (`edu-payment` message), then shows "Paid" or "Not paid".
 */
export function PaymentModal({
  checkout,
  title,
  doneText,
  onClose,
  onPaid,
}: {
  checkout: Checkout | null;
  title: string;
  /** What the person can do now, shown after a confirmed payment. */
  doneText: string;
  onClose: () => void;
  onPaid?: () => void;
}) {
  const [step, setStep] = useState<Step>('pay');

  useEffect(() => {
    if (!checkout) return;
    setStep('pay');
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const r = await api<{ status: string }>(
          `/payments/status?${new URLSearchParams({ OrderMerchantReference: checkout.merchantRef })}`,
        );
        if (!live) return;
        if (r.status === 'COMPLETED') {
          setStep('done');
          onPaid?.();
          return;
        }
        if (r.status === 'FAILED' || r.status === 'INVALID') return setStep('failed');
      } catch {
        /* try again on the next tick */
      }
      if (live) timer = setTimeout(() => void check(), 4000);
    };
    const onMessage = (e: MessageEvent<{ type?: string }>) => {
      if (e.origin === window.location.origin && e.data?.type === 'edu-payment') {
        clearTimeout(timer);
        void check();
      }
    };
    window.addEventListener('message', onMessage);
    timer = setTimeout(() => void check(), 4000);
    return () => {
      live = false;
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only for a new checkout
  }, [checkout?.merchantRef]);

  return (
    <Dialog.Root open={Boolean(checkout)} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0f3f22]/55 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(e) => step === 'pay' && e.preventDefault()}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-[22px] bg-white text-ink shadow-xl focus:outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-6 sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(560px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[22px]"
        >
          <div className="flex items-center gap-3 bg-navy-deep px-4 py-3 text-white sm:px-5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange text-on-orange">
              <CreditCard className="size-[18px]" aria-hidden />
            </span>
            <Dialog.Title className="min-w-0 flex-1 truncate text-[17px] font-[900] text-white">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="grid size-10 cursor-pointer place-items-center rounded-full text-white/85 hover:bg-white/10 hover:text-white"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
            {checkout && step === 'pay' && (
              <div className="space-y-3">
                <iframe
                  src={checkout.redirectUrl}
                  title="Pesapal payment"
                  className="h-[min(620px,68dvh)] w-full rounded-[12px] border border-line bg-white"
                />
                <p role="status" className="flex items-center gap-2 text-[13px] text-muted">
                  <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
                  With Mobile Money, approve the prompt on your phone. This window updates by itself.
                </p>
                <a
                  href={checkout.redirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-[13px] font-semibold text-navy underline"
                >
                  Payment page not showing? Open it in a new tab
                </a>
              </div>
            )}
            {step === 'done' && (
              <div className="space-y-4 py-6 text-center">
                <CheckCircle2 className="mx-auto size-12 text-ok" aria-hidden />
                <p className="text-[17px] font-bold">Payment received</p>
                <p className="text-[14px] text-muted">{doneText}</p>
                <Button variant="navy" onClick={onClose}>
                  Done
                </Button>
              </div>
            )}
            {step === 'failed' && (
              <div className="space-y-4 py-6 text-center">
                <XCircle className="mx-auto size-12 text-bad" aria-hidden />
                <p className="text-[17px] font-bold">The payment did not go through</p>
                <p className="text-[14px] text-muted">
                  Nothing was charged. You can close this and try again.
                </p>
                <Button variant="outline" onClick={onClose}>
                  Close
                </Button>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
