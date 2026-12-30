'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, X, XCircle, type LucideIcon } from 'lucide-react';
import { FormAlert } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { celebrate } from '@/lib/celebrate';
import { ApiError } from '@/lib/api';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PayHelp } from './pay-help';
import {
  BIG,
  ChoiceRow,
  PayButton,
  PaySide,
  PesapalFrame,
  StepBars,
  TWO_SIDES,
  usePaymentWatch,
  type Checkout,
} from './pay-parts';

/** One thing that can be paid for in the pop-up, with its own green side. */
export interface PayOption {
  code: string;
  name: string;
  badge?: string;
  note: string;
  priceUGX: number;
  /** Small line under the price, e.g. the price per day. */
  under?: string;
  side: { title: string; line: string; items: { icon: LucideIcon; title: string; text?: string }[] };
}

type Step = 'choose' | 'pay' | 'done' | 'failed';

/**
 * Every payment in a pop-up (owner, 2026-12-14), in the two-sided look of the pass pop-up (owner, 2026-12-17): first
 * what you pay for, then Pesapal (Mobile Money or card) in a frame inside this window, never as a new page. The order
 * is made when the person presses "Pay", so only looking leaves nothing behind.
 */
export function PaymentModal({
  open,
  pill,
  title,
  stepName,
  options,
  initial,
  promise,
  doneText,
  order,
  onClose,
  onPaid,
}: {
  open: boolean;
  /** Small label on the green side. */
  pill: string;
  title: string;
  /** Name of the first step: "Your plan", "Your order". */
  stepName: string;
  options: PayOption[];
  /** The option that is ticked when the pop-up opens. */
  initial?: string;
  promise: string;
  /** What the person can do now, shown after a confirmed payment. */
  doneText: string;
  order: (code: string) => Promise<Checkout>;
  onClose: () => void;
  onPaid?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>('choose');
  const [choice, setChoice] = useState<string | undefined>(initial);
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCheckout(null);
    if (!open) return;
    setStep('choose');
    setChoice(initial);
    setError(null);
  }, [open, initial]);

  // A new screen: move the focus to its title, so screen readers say where they are.
  useEffect(() => {
    if (open) heading.current?.focus({ preventScroll: true });
  }, [step, open]);

  usePaymentWatch(
    open && step === 'pay' ? checkout : null,
    () => {
      setStep('done');
      onPaid?.();
    },
    () => setStep('failed'),
  );

  const chosen = options.find((o) => o.code === choice) ?? options[0];
  if (!chosen) return null;

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      setCheckout(await order(chosen.code));
      setStep('pay');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not start the payment. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const back = () => {
    setCheckout(null);
    setStep('choose');
  };
  const titles: Record<Step, string> = {
    choose: title,
    pay: 'Pay with Mobile Money or card',
    done: 'Payment received',
    failed: 'The payment did not go through',
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#05170f]/60 backdrop-blur-[6px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          // Start at the title, not at the close button.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            heading.current?.focus({ preventScroll: true });
          }}
          // A click outside does not close it (owner, 2026-12-17): only the X and the Esc key do.
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed inset-x-0 bottom-0 z-50 overflow-hidden rounded-t-[26px] bg-white text-ink shadow-[0_30px_80px_rgb(5_42_27/0.35)] focus:outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-6 motion-reduce:data-[state=open]:animate-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(500px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[26px] lg:w-[min(1080px,calc(100vw-64px))]"
        >
          <div className={cn('relative flex max-h-[94dvh] flex-col', TWO_SIDES)}>
            <PaySide
              pill={pill}
              {...chosen.side}
              foot="Secure payment · Pesapal confirms it, then we open it for you"
              hideOnPhone={step === 'pay'}
            />
            <Dialog.Close
              aria-label="Close"
              className="absolute top-3 right-3 z-10 grid size-11 cursor-pointer place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:bg-page"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>

            {/* key: each screen starts at its top. */}
            <div
              key={step}
              className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5 lg:py-6"
            >
              <div className="my-auto w-full">
                {(step === 'pay' || step === 'failed') && (
                  <button
                    type="button"
                    onClick={back}
                    className="mb-1 -ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-navy hover:underline"
                  >
                    <ArrowLeft className="size-4" aria-hidden /> Back
                  </button>
                )}
                {step === 'choose' && <StepBars step={1} text={stepName} className="lg:pr-14" />}
                {step === 'pay' && <StepBars step={2} text="Pay" className="mb-3" />}
                <Dialog.Title
                  ref={heading}
                  tabIndex={-1}
                  className={cn(
                    'text-[22px] leading-tight font-[800]! tracking-tight text-ink outline-none',
                    step === 'done' && 'text-center',
                  )}
                >
                  {titles[step]}
                </Dialog.Title>

                {step === 'choose' && (
                  <div className="mt-3 space-y-3">
                    <FormAlert>{error}</FormAlert>
                    <fieldset className="grid gap-2.5">
                      <legend className="sr-only">{stepName}</legend>
                      {options.map((o) => (
                        <ChoiceRow
                          key={o.code}
                          group="pay-option"
                          value={o.code}
                          checked={o.code === chosen.code}
                          onChoose={() => setChoice(o.code)}
                          name={o.name}
                          badge={o.badge}
                          note={o.note}
                          priceUGX={o.priceUGX}
                          under={o.under}
                        />
                      ))}
                    </fieldset>
                    <PayButton
                      priceUGX={chosen.priceUGX}
                      busy={busy}
                      onPay={() => void pay()}
                      promise={promise}
                    />
                    <PayHelp />
                  </div>
                )}

                {step === 'pay' && checkout && (
                  <>
                    <p className="mt-1 text-[15px] text-muted">
                      {chosen.name} · <strong className="text-ink">{ugx(chosen.priceUGX)}</strong>
                    </p>
                    <PesapalFrame url={checkout.redirectUrl} />
                    <PayHelp reference={checkout.merchantRef} />
                  </>
                )}

                {step === 'done' && (
                  <div className="mt-3 space-y-4 text-center">
                    <CheckCircle2 className="mx-auto size-14 text-ok" aria-hidden />
                    <p className="text-[16px]">{doneText}</p>
                    <Button
                      className={BIG}
                      onClick={() => {
                        onClose();
                        celebrate(doneText);
                      }}
                    >
                      Continue
                    </Button>
                  </div>
                )}

                {step === 'failed' && (
                  <div className="mt-3 space-y-4 text-center">
                    <XCircle className="mx-auto size-14 text-bad" aria-hidden />
                    <p className="text-[16px]">
                      Try again, or use another number.
                      {checkout && (
                        <span className="mt-1 block text-[15px] text-muted">
                          Did money leave your phone? Do not pay twice. Tell us this reference:{' '}
                          <b className="text-ink">{checkout.merchantRef}</b>
                        </span>
                      )}
                    </p>
                    <PayHelp reference={checkout?.merchantRef} />
                    <Button className={BIG} onClick={back}>
                      Try again
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
