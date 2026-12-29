'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  GitCompareArrows,
  Loader2,
  Phone,
  Smartphone,
  HandCoins,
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
import { celebrate } from '@/lib/celebrate';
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
    title: 'Course fees',
    text: 'Tuition for every course.',
  },
  { icon: Phone, title: 'Who to call', text: 'University contacts, and how to apply.' },
  { icon: HandCoins, title: 'Bursaries', text: 'Who gives them, who can apply and how.' },
  {
    icon: GitCompareArrows,
    title: 'The full list, and Compare',
    text: 'Every university and college, 3 side by side.',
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
    if ((step !== 'plans' && step !== 'phone') || plans) return;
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
  const from = plans?.length ? Math.min(...plans.map((p) => p.priceUGX)) : 0;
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
              title="View everything"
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
            className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5 lg:py-6"
          >
            <div className="my-auto w-full">
              {back && (
                <button
                  type="button"
                  onClick={() => goBack(back)}
                  className="-ml-2 mb-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] font-semibold text-navy hover:underline"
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
                  'text-[22px] leading-tight font-[800] tracking-tight outline-none',
                  step === 'done' && 'text-center',
                  step === 'mine' && 'mb-3 pr-14',
                )}
              >
                {title[step]}
              </h2>

              <div className="empty:hidden [&:not(:empty)]:mt-3">
                <FormAlert>{error}</FormAlert>
              </div>

              {step === 'phone' && (
                <form onSubmit={submitPhone} className="mt-2 space-y-3">
                  <p className="text-[15.5px] leading-relaxed text-muted">
                    {mode === 'mine'
                      ? 'Use the number you paid with.'
                      : `Then choose a pass${from ? ` (from ${ugx(from)})` : ''} and pay. Have a pass? Use the same number.`}
                  </p>
                  <label className="block">
                    <span className="mb-1.5 block text-[15px] font-semibold">Phone number</span>
                    <FieldBox icon={Smartphone} ok={isPhone(phone)}>
                      <Input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        autoFocus
                        required
                        placeholder="0772 123 456"
                        className="min-h-14 pl-12 text-[18px]"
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
                    <p className="text-center text-[14px] text-muted">
                      We text you a one-time code. No password needed.
                    </p>
                  )}
                </form>
              )}

              {step === 'password' && (
                <form onSubmit={signInWithPassword} className="mt-2 space-y-3">
                  <p className="text-[15.5px] leading-relaxed text-muted">
                    For <strong className="text-ink">{phone}</strong>. New here? Choose a password now. You
                    use it with your number to open your pass again.
                  </p>
                  {/* Hidden, so the browser saves the password with the right phone number. */}
                  <input type="text" name="username" autoComplete="username" value={phone} readOnly hidden />
                  <div>
                    <label htmlFor="pass-password" className="mb-1.5 block text-[15px] font-semibold">
                      Password
                    </label>
                    <PasswordInput
                      id="pass-password"
                      autoComplete="current-password"
                      autoFocus
                      required
                      className="min-h-14 pl-12 text-[18px]"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      aria-describedby="pass-pw-hint"
                    />
                    <p id="pass-pw-hint" className="mt-1.5 text-[14px] text-muted">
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
                <form onSubmit={verify} className="mt-2 space-y-3">
                  <p className="text-[15.5px] text-muted">
                    We sent a 6-digit code to <strong className="text-ink">{masked}</strong>.
                  </p>
                  <label className="block">
                    <span className="mb-1.5 block text-[15px] font-semibold">Code</span>
                    <Input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      autoFocus
                      required
                      maxLength={6}
                      pattern="\d{6}"
                      className="min-h-14 text-center text-[23px] font-bold tracking-[0.4em]"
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
                    className="min-h-11 w-full text-[15px] font-semibold text-navy underline"
                  >
                    Send a new code
                  </button>
                </form>
              )}

              {step === 'plans' && (
                <div className="mt-1.5 space-y-3">
                  <p className="text-[15.5px] text-muted">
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
                          // The title says "pass" already; screen readers still hear the full name.
                          name={
                            <span>
                              {p.name.replace(/ pass$/i, '')}
                              <span className="sr-only"> pass</span>
                            </span>
                          }
                          badge={p.code === cheapest && plans.length > 1 ? 'Best value' : undefined}
                          note={p.days === 1 ? '24 hours' : `${p.days} days`}
                          priceUGX={p.priceUGX}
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
                <div className="mt-3 space-y-4 text-center">
                  <CheckCircle2 className="mx-auto size-14 text-ok" aria-hidden />
                  <p className="text-[16px]">
                    Payment received. You can open every profile
                    {info?.active ? ` until ${when(info.accessUntil ?? info.active.endsAt)}` : ''}.
                  </p>
                  <Button
                    className={BIG}
                    autoFocus
                    onClick={() => {
                      if (mode === 'gate') onUnlocked();
                      else setStep('mine');
                      celebrate('Your pass is active. Every profile is open.');
                    }}
                  >
                    {mode === 'gate' ? 'Continue' : 'See my pass'}
                  </Button>
                </div>
              )}

              {step === 'failed' && (
                <div className="mt-3 space-y-4 text-center">
                  <XCircle className="mx-auto size-14 text-bad" aria-hidden />
                  <p className="text-[16px]">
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
  const paid = info.payments.filter((p) => p.status === 'PAID');
  const totalPaid = paid.reduce((n, p) => n + p.totalUGX, 0);
  return (
    <div className="space-y-3">
      {info.active ? <PassTicket info={info} /> : <NoPass />}

      <Button className="w-full" onClick={onBuy}>
        {info.active ? 'Add more time' : 'Get a pass'}
      </Button>
      {info.active && (
        <p className="-mt-2 text-center text-[13.5px] text-muted">
          Extra time starts when this pass ends, so you never lose a minute.
        </p>
      )}

      <section aria-labelledby="pass-payments">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h3 id="pass-payments" className="text-[15px] font-bold">
            Payments
          </h3>
          {paid.length > 0 && (
            <span className="text-[13.5px] text-muted">
              {ugx(totalPaid)} paid · {paid.length} {paid.length === 1 ? 'payment' : 'payments'}
            </span>
          )}
        </div>
        {info.payments.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-line px-3 py-3 text-center text-[15px] text-muted">
            No payments yet.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-[14px] border border-line">
            {info.payments.map((p) => (
              <PaymentRow key={p.id} p={p} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** What a pass opens, shown on the pass card and the empty state. */
const OPENS = ['Every university and college', 'Every course and its fees', 'Every bursary and how to apply'];

/** The active pass as a ticket: plan, a live countdown, how much time is left, and when it started and ends. */
function PassTicket({ info }: { info: PassInfo }) {
  const active = info.active!;
  const endIso = info.accessUntil ?? active.endsAt;
  const end = Date.parse(endIso);
  // The pass window began with the earliest paid pass that still runs (extra time chains on to the end).
  const starts = info.payments
    .filter((p) => p.status === 'PAID' && p.startsAt && p.endsAt && Date.parse(p.endsAt) > Date.now())
    .map((p) => Date.parse(p.startsAt!));
  const start = starts.length ? Math.min(...starts) : end - 24 * 3600_000;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const left = Math.max(0, end - now);
  const share = end > start ? Math.min(1, left / (end - start)) : 0;
  const soon = left < 3600_000;
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor((left % 86_400_000) / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  const sec = Math.floor((left % 60_000) / 1000);
  const parts: [number, string][] =
    d > 0
      ? [
          [d, 'days'],
          [h, 'hrs'],
          [m, 'min'],
        ]
      : [
          [h, 'hrs'],
          [m, 'min'],
          [sec, 'sec'],
        ];
  return (
    <div className="on-green relative overflow-hidden rounded-[18px] bg-hero p-4 text-white shadow-[0_18px_40px_-20px_rgb(5_42_27/0.7)]">
      {/* Ticket notches */}
      <span aria-hidden className="absolute top-[58%] -left-3 size-6 rounded-full bg-white" />
      <span aria-hidden className="absolute top-[58%] -right-3 size-6 rounded-full bg-white" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12.5px] font-bold tracking-[0.14em] text-[#ffc46e] uppercase">Parent pass</p>
          <p className="mt-1 text-[23px] leading-tight font-extrabold">{active.name}</p>
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-bold',
            soon ? 'bg-[#fdf0df] text-[#8a4b00]' : 'bg-white/15 text-white',
          )}
        >
          <span className="relative flex size-2">
            <span
              className={cn(
                'absolute inline-flex size-full animate-ping rounded-full opacity-75 motion-reduce:animate-none',
                soon ? 'bg-orange' : 'bg-[#4ade80]',
              )}
            />
            <span
              className={cn('relative inline-flex size-2 rounded-full', soon ? 'bg-orange' : 'bg-[#4ade80]')}
            />
          </span>
          {soon ? 'Ends soon' : 'Active'}
        </span>
      </div>

      <div
        className="mt-3 grid grid-cols-3 gap-2"
        role="timer"
        aria-label={`Time left: ${parts.map(([n, u]) => `${n} ${u}`).join(', ')}`}
      >
        {parts.map(([n, u]) => (
          <div key={u} className="rounded-[12px] bg-white/10 px-2 py-2 text-center ring-1 ring-white/10">
            <span className="block text-[25px] leading-none font-extrabold tabular-nums">
              {String(n).padStart(2, '0')}
            </span>
            <span className="mt-1 block text-[12px] font-semibold tracking-wide text-white/85 uppercase">
              {u}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3">
        <div className="h-2 overflow-hidden rounded-full bg-white/15" aria-hidden>
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,#f39c32,#ffd062)] transition-[width] duration-1000"
            style={{ width: `${Math.max(2, share * 100)}%` }}
          />
        </div>
        <div className="mt-3 flex justify-between gap-3 border-t border-dashed border-white/25 pt-3 text-[13.5px]">
          <span>
            <span className="block text-white/85">Started</span>
            <span className="font-semibold">{when(new Date(start).toISOString())}</span>
          </span>
          <span className="text-right">
            <span className="block text-white/85">Ends</span>
            <span className="font-semibold">{when(endIso)}</span>
          </span>
        </div>
      </div>

      <ul className="mt-3 space-y-1 text-[14px]">
        {OPENS.map((t) => (
          <li key={t} className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-[#ffc46e]" aria-hidden /> {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

function NoPass() {
  return (
    <div className="rounded-[18px] border border-line bg-page p-4">
      <p className="flex items-center gap-2 text-[16px] font-bold text-ink">
        <Clock className="size-5 text-muted" aria-hidden /> No active pass
      </p>
      <p className="mt-1 text-[15px] text-muted">Schools are free. A pass opens:</p>
      <ul className="mt-2 space-y-1 text-[14.5px] text-ink">
        {OPENS.map((t) => (
          <li key={t} className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-ok" aria-hidden /> {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One payment: plan and amount, how it was paid, dates, a copyable reference, and its status. */
function PaymentRow({ p }: { p: PassPayment }) {
  const s = STATUS[p.status];
  const [copied, setCopied] = useState(false);
  const card = /card|visa|master/i.test(p.method ?? '');
  const Icon = card ? CreditCard : Smartphone;
  return (
    <li className="flex items-start gap-3 px-3 py-3 text-[14px]">
      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-page text-navy">
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-semibold text-ink">{p.name}</span>
          <span className="font-bold text-ink tabular-nums">{ugx(p.totalUGX)}</span>
        </span>
        <span className="block text-muted">
          {when(p.paidAt ?? p.createdAt)}
          {p.method ? ` · ${p.method}` : ''}
        </span>
        {p.status === 'PAID' && p.endsAt && (
          <span className="block text-muted">Open until {when(p.endsAt)}</span>
        )}
        <span className="mt-1 flex items-center gap-2">
          <Badge tone={s.tone}>{s.label}</Badge>
          <button
            type="button"
            onClick={() =>
              void navigator.clipboard?.writeText(p.merchantRef).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              })
            }
            className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-[7px] px-1.5 font-mono text-[12.5px] text-muted hover:bg-page hover:text-ink focus-visible:ring-2 focus-visible:ring-[#2a7a4f]/40 focus-visible:outline-none"
            aria-label={`Copy reference ${p.merchantRef}`}
          >
            {p.merchantRef}
            {copied ? (
              <Check className="size-3.5 text-ok" aria-hidden />
            ) : (
              <Copy className="size-3.5" aria-hidden />
            )}
          </button>
        </span>
        {p.retryUrl && (
          <a
            href={p.retryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block font-semibold text-navy underline"
          >
            Finish this payment
          </a>
        )}
      </span>
    </li>
  );
}
