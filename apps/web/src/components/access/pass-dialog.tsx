'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  GitCompareArrows,
  Loader2,
  Phone,
  Smartphone,
  Star,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { FieldBox, isPhone } from '@/components/auth/field-box';
import { PasswordInput } from '@/components/auth/password-input';
import { FormAlert } from '@/components/forms';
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
} from '@/components/payments/pay-parts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, api } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAccess, type PassInfo, type PassPayment } from './access-provider';

type Step = 'phone' | 'code' | 'password' | 'plans' | 'pay' | 'done' | 'failed' | 'mine';
interface Plan {
  code: 'DAY' | 'WEEK' | 'MONTH';
  name: string;
  days: number;
  priceUGX: number;
}

/** What a pass opens, on the green side. Only what the profiles really show. */
const BENEFITS = [
  {
    icon: Wallet,
    title: 'The real fees',
    text: 'Fees per class or programme, so you can plan before you visit.',
  },
  { icon: Phone, title: 'Who to call', text: 'Contacts of the school or university, and how to apply.' },
  { icon: Star, title: 'Results and reviews', text: 'Exam results, facilities and what other parents say.' },
  {
    icon: GitCompareArrows,
    title: 'The full list, and Compare',
    text: 'Every school that fits, and 3 of them side by side.',
  },
];

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', {
        timeZone: 'Africa/Kampala',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');

/**
 * The pass pop-up. "gate": phone → SMS code (or password while SMS is off) → choose a pass → Pesapal checkout inside
 * the pop-up → unlocked. Two sides in the colours of the page top (owner, 2026-12-17): what you get, and one thing to do.
 * "mine": the small "My pass" page with the pass and its payments (no dashboard for parents and students).
 */
export function PassDialog({
  mode,
  onClose,
  onUnlocked,
}: {
  mode: 'gate' | 'mine' | null;
  onClose: () => void;
  onUnlocked: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { user, reload } = useAuth();
  const { info, refresh } = useAccess();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [normalized, setNormalized] = useState('');
  const [masked, setMasked] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  /** false = SMS switched off on the server (testing): phone + password instead of an SMS code. */
  const [sms, setSms] = useState<boolean | null>(null);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [choice, setChoice] = useState<Plan['code']>('WEEK');
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Open / close the native dialog, and pick the first step each time it opens.
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (mode && !d.open) {
      setError(null);
      setCode('');
      setCheckout(null);
      setStep(!user ? 'phone' : mode === 'mine' ? 'mine' : 'plans');
      d.showModal();
      // The browser picks the close button; start at the phone field, or at the title when there is none.
      (d.querySelector<HTMLElement>('input[type="tel"]') ?? heading.current)?.focus();
    }
    if (!mode && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the pop-up opens or closes
  }, [mode]);

  // A new screen without a field to type in: move the focus to its title, so screen readers say where they are.
  useEffect(() => {
    if (ref.current?.open && ['plans', 'pay', 'failed', 'mine'].includes(step))
      heading.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (!mode || sms !== null) return;
    api<{ sms?: boolean }>('/auth/providers')
      .then((r) => setSms(r.sms !== false))
      .catch(() => setSms(true));
  }, [mode, sms]);

  useEffect(() => {
    if (step !== 'plans' || plans) return;
    api<Plan[]>('/access/plans')
      .then(setPlans)
      .catch((e: unknown) => setError(errorText(e)));
  }, [step, plans]);

  usePaymentWatch(
    step === 'pay' ? checkout : null,
    () => void refresh().then(() => setStep('done')),
    () => setStep('failed'),
  );

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = (e?: React.FormEvent) => {
    e?.preventDefault();
    void run(async () => {
      const r = await api<{ phone: string; masked: string }>('/access/phone', {
        method: 'POST',
        json: { phone },
      });
      setNormalized(r.phone);
      setMasked(r.masked);
      setCode('');
      setStep('code');
    });
  };

  /** After the phone is proven (SMS code) or the password checked: refresh and move on. */
  const signedIn = async (r: { pass: PassInfo }) => {
    await reload();
    await refresh();
    if (mode === 'mine') setStep('mine');
    else if (r.pass.unlocked) onUnlocked();
    else setStep('plans');
  };

  const submitPhone = (e: React.FormEvent) => {
    if (sms) return sendCode(e);
    e.preventDefault();
    setError(null);
    setPassword('');
    setStep('password');
  };

  const signInWithPassword = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await api<{ pass: PassInfo }>('/access/phone/password', {
        method: 'POST',
        json: { phone, password },
      });
      setPassword('');
      await signedIn(r);
    });
  };

  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await api<{ pass: PassInfo }>('/access/phone/verify', {
        method: 'POST',
        json: { phone: normalized, code },
      });
      await signedIn(r);
    });
  };

  const pay = () =>
    void run(async () => {
      const r = await api<Checkout>('/access/buy', { method: 'POST', json: { plan: choice } });
      setCheckout(r);
      setStep('pay');
    });

  const title: Record<Step, string> = {
    phone: 'Enter your phone number',
    code: 'Enter the SMS code',
    password: 'Your password',
    plans: 'Choose a pass',
    pay: 'Pay with Mobile Money or card',
    done: 'Your pass is active',
    failed: 'The payment did not go through',
    mine: 'My pass',
  };

  const goBack = (to: Step) => {
    setError(null);
    setStep(to);
  };
  const back: Step | null =
    step === 'code' || step === 'password'
      ? 'phone'
      : step === 'pay' || step === 'failed'
        ? 'plans'
        : step === 'plans' && mode === 'mine'
          ? 'mine'
          : null;
  const signingIn = step === 'phone' || step === 'code' || step === 'password';
  const chosen = plans?.find((p) => p.code === choice);
  const cheapest = plans?.length
    ? plans.reduce((a, b) => (b.priceUGX / b.days < a.priceUGX / a.days ? b : a)).code
    : null;
  const spinner = busy && <Loader2 className="size-5 animate-spin" aria-hidden />;

  return (
    <dialog
      ref={ref}
      aria-labelledby="pass-dialog-title"
      // A click outside does not close it (owner, 2026-12-17): only the X and the Esc key do.
      onClose={onClose}
      className={cn(
        'mx-0 mt-auto mb-0 max-h-[94dvh] w-full max-w-none overflow-hidden rounded-t-[26px] bg-white p-0 text-ink shadow-[0_30px_80px_rgb(5_42_27/0.35)] backdrop:bg-[#05170f]/60 backdrop:backdrop-blur-[6px] open:animate-[review-pop_200ms_cubic-bezier(0.23,1,0.32,1)] motion-reduce:open:animate-none sm:m-auto sm:w-[min(500px,calc(100vw-32px))] sm:rounded-[26px]',
        step !== 'mine' && 'lg:w-[min(1080px,calc(100vw-64px))]',
      )}
    >
      {/* Content only while open, so the hidden form never sits on every page (labels, autofill). */}
      {mode && (
        <div className={cn('relative flex max-h-[94dvh] flex-col', step !== 'mine' && TWO_SIDES)}>
          {step !== 'mine' && (
            <PaySide
              pill={`${BRAND} pass`}
              title="Unlock everything in 2 steps"
              line="Your phone number, then pay with MoMo, Airtel Money or card."
              items={BENEFITS}
              foot="Secure payment · Opens as soon as you have paid"
              hideOnPhone={step === 'pay'}
            />
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 z-10 grid size-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:bg-page"
          >
            <X className="size-5" aria-hidden />
          </button>

          {/* key: each screen starts at its top. */}
          <div
            key={step}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5 py-5 sm:px-8 sm:py-6 lg:py-8"
          >
            <div className="my-auto w-full">
              {back && (
                <button
                  type="button"
                  onClick={() => goBack(back)}
                  className="-ml-2 mb-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15.5px] font-semibold text-navy hover:underline"
                >
                  <ArrowLeft className="size-4" aria-hidden />
                  {signingIn ? 'Change number' : 'Back'}
                </button>
              )}
              {mode === 'gate' && step !== 'done' && (
                <StepBars
                  step={signingIn ? 1 : 2}
                  text={signingIn ? 'Your number' : 'Pay'}
                  className={cn(!back && 'lg:pr-14', step === 'pay' && 'mb-3')}
                />
              )}
              <h2
                id="pass-dialog-title"
                ref={heading}
                tabIndex={-1}
                className={cn(
                  'text-[22.5px] leading-tight font-[800] tracking-tight outline-none',
                  step === 'done' && 'text-center',
                  step === 'mine' && 'mb-4 pr-14',
                )}
              >
                {title[step]}
              </h2>

              <div className="empty:hidden [&:not(:empty)]:mt-3">
                <FormAlert>{error}</FormAlert>
              </div>

              {step === 'phone' && (
                <form onSubmit={submitPhone} className="mt-2 space-y-4">
                  <p className="text-[16px] leading-relaxed text-muted">
                    {mode === 'mine'
                      ? 'Use the number you paid with.'
                      : 'Next you choose a pass and pay, and every profile opens. Already have a pass? Use the same number.'}
                  </p>
                  <label className="block">
                    <span className="mb-1.5 block text-[15.5px] font-semibold">Phone number</span>
                    <FieldBox icon={Smartphone} ok={isPhone(phone)}>
                      <Input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        autoFocus
                        required
                        placeholder="0772 123 456"
                        className="min-h-14 pl-12 text-[18.5px]"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </FieldBox>
                  </label>
                  <Button type="submit" className={BIG} disabled={busy || sms === null || !isPhone(phone)}>
                    {spinner}
                    {sms ? 'Send me a code' : 'Continue'}
                  </Button>
                  {sms && (
                    <p className="text-center text-[14.5px] text-muted">
                      We text you a one-time code. No password needed.
                    </p>
                  )}
                </form>
              )}

              {step === 'password' && (
                <form onSubmit={signInWithPassword} className="mt-2 space-y-4">
                  <p className="text-[16px] leading-relaxed text-muted">
                    For <strong className="text-ink">{phone}</strong>. New here? Choose a password now. You
                    use it with your number to open your pass again.
                  </p>
                  {/* Hidden, so the browser saves the password with the right phone number. */}
                  <input type="text" name="username" autoComplete="username" value={phone} readOnly hidden />
                  <div>
                    <label htmlFor="pass-password" className="mb-1.5 block text-[15.5px] font-semibold">
                      Password
                    </label>
                    <PasswordInput
                      id="pass-password"
                      autoComplete="current-password"
                      autoFocus
                      required
                      className="min-h-14 pl-12 text-[18.5px]"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      aria-describedby="pass-pw-hint"
                    />
                    <p id="pass-pw-hint" className="mt-1.5 text-[14.5px] text-muted">
                      New: at least 8 characters with a letter and a number.
                    </p>
                  </div>
                  <Button type="submit" className={BIG} disabled={busy || !password}>
                    {spinner}
                    Continue
                  </Button>
                </form>
              )}

              {step === 'code' && (
                <form onSubmit={verify} className="mt-2 space-y-4">
                  <p className="text-[16px] text-muted">
                    We sent a 6-digit code to <strong className="text-ink">{masked}</strong>.
                  </p>
                  <label className="block">
                    <span className="mb-1.5 block text-[15.5px] font-semibold">Code</span>
                    <Input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      autoFocus
                      required
                      maxLength={6}
                      pattern="\d{6}"
                      className="min-h-14 text-center text-[23.5px] font-bold tracking-[0.4em]"
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                  </label>
                  <Button type="submit" className={BIG} disabled={busy || code.length !== 6}>
                    {spinner}
                    Continue
                  </Button>
                  <button
                    type="button"
                    onClick={() => sendCode()}
                    disabled={busy}
                    className="min-h-11 w-full text-[15.5px] font-semibold text-navy underline"
                  >
                    Send a new code
                  </button>
                </form>
              )}

              {step === 'plans' && (
                <div className="mt-1.5 space-y-4">
                  <p className="text-[16px] text-muted">
                    Every pass opens everything. Only the length differs.
                    {info?.accessUntil &&
                      ` A new pass starts when your current one ends (${when(info.accessUntil)}).`}
                  </p>
                  {!plans ? (
                    <p className="text-muted">{error ? '' : 'Loading…'}</p>
                  ) : (
                    <fieldset className="grid gap-2.5">
                      <legend className="sr-only">Pass</legend>
                      {plans.map((p) => (
                        <ChoiceRow
                          key={p.code}
                          group="pass"
                          value={p.code}
                          checked={choice === p.code}
                          onChoose={() => setChoice(p.code)}
                          name={p.name}
                          badge={p.code === cheapest && plans.length > 1 ? 'Best value' : undefined}
                          note={
                            <>
                              {p.days === 1 ? '24 hours' : `${p.days} days`}
                              <span className="max-sm:hidden"> of full access</span>
                            </>
                          }
                          priceUGX={p.priceUGX}
                          under={p.days > 1 ? `${ugx(Math.round(p.priceUGX / p.days))} a day` : undefined}
                        />
                      ))}
                    </fieldset>
                  )}
                  <PayButton
                    priceUGX={chosen?.priceUGX}
                    busy={busy}
                    disabled={!chosen}
                    onPay={pay}
                    promise="Never renews by itself"
                  />
                </div>
              )}

              {step === 'pay' && checkout && <PesapalFrame url={checkout.redirectUrl} />}

              {step === 'done' && (
                <div className="mt-4 space-y-5 text-center">
                  <CheckCircle2 className="mx-auto size-14 text-ok" aria-hidden />
                  <p className="text-[16.5px]">
                    Payment received. You can open every profile
                    {info?.active ? ` until ${when(info.accessUntil ?? info.active.endsAt)}` : ''}.
                  </p>
                  <Button
                    className={BIG}
                    autoFocus
                    onClick={mode === 'gate' ? onUnlocked : () => setStep('mine')}
                  >
                    {mode === 'gate' ? 'Continue' : 'See my pass'}
                  </Button>
                </div>
              )}

              {step === 'failed' && (
                <div className="mt-4 space-y-5 text-center">
                  <XCircle className="mx-auto size-14 text-bad" aria-hidden />
                  <p className="text-[16.5px]">
                    No money was taken. You can try again with another number or method.
                  </p>
                  <Button className={BIG} onClick={() => goBack('plans')}>
                    Try again
                  </Button>
                </div>
              )}

              {step === 'mine' && <MyPass info={info} onBuy={() => setStep('plans')} />}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

const STATUS: Record<PassPayment['status'], { label: string; tone: 'green' | 'amber' | 'red' | 'grey' }> = {
  PAID: { label: 'Paid', tone: 'green' },
  PENDING: { label: 'Pending', tone: 'amber' },
  FAILED: { label: 'Failed', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'grey' },
};

function MyPass({ info, onBuy }: { info: PassInfo | null; onBuy: () => void }) {
  if (!info) return <p className="text-muted">Loading…</p>;
  return (
    <div className="space-y-4">
      <div className={cn('rounded-[14px] p-4', info.active ? 'bg-ok-bg text-ok' : 'bg-page text-ink')}>
        {info.active ? (
          <>
            <p className="flex items-center gap-2 text-[16.5px] font-bold">
              <CheckCircle2 className="size-5" aria-hidden /> {info.active.name} active
            </p>
            <p className="mt-1 text-[15.5px]">
              Open every profile until <strong>{when(info.accessUntil ?? info.active.endsAt)}</strong>.
            </p>
          </>
        ) : (
          <>
            <p className="flex items-center gap-2 text-[16.5px] font-bold">
              <Clock className="size-5" aria-hidden /> No active pass
            </p>
            <p className="mt-1 text-[15.5px] text-muted">
              Search is free. A pass opens full profiles and Compare.
            </p>
          </>
        )}
      </div>
      <Button className="w-full" onClick={onBuy}>
        {info.active ? 'Add more time' : 'Get a pass'}
      </Button>

      <section aria-labelledby="pass-payments">
        <h3 id="pass-payments" className="mb-2 text-[15.5px] font-bold">
          Payments
        </h3>
        {info.payments.length === 0 ? (
          <p className="text-[15.5px] text-muted">No payments yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-[14px] border border-line">
            {info.payments.map((p) => {
              const s = STATUS[p.status];
              return (
                <li key={p.id} className="flex items-start gap-3 px-3 py-2.5 text-[14.5px]">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">
                      {p.name} · {ugx(p.totalUGX)}
                    </span>
                    <span className="block text-muted">
                      {when(p.paidAt ?? p.createdAt)}
                      {p.method ? ` · ${p.method}` : ''}
                      {p.status === 'PAID' && p.endsAt ? ` · until ${when(p.endsAt)}` : ''}
                    </span>
                    <span className="block text-[13.5px] text-muted">Ref {p.merchantRef}</span>
                    {p.retryUrl && (
                      <a
                        href={p.retryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-navy underline"
                      >
                        Finish this payment
                      </a>
                    )}
                  </span>
                  <Badge tone={s.tone}>{s.label}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
