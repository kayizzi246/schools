'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  Smartphone,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { FormAlert } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, api } from '@/lib/api';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAccess, type PassInfo, type PassPayment } from './access-provider';

type Step = 'phone' | 'code' | 'plans' | 'pay' | 'done' | 'failed' | 'mine';
interface Plan {
  code: 'DAY' | 'WEEK' | 'MONTH';
  name: string;
  days: number;
  priceUGX: number;
}
interface Checkout {
  merchantRef: string;
  redirectUrl: string;
}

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
 * The pass pop-up. "gate": phone → SMS code → choose a pass → Pesapal checkout inside the pop-up → unlocked.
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
    }
    if (!mode && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the pop-up opens or closes
  }, [mode]);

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

  // While Pesapal is open: ask our API every 4 s, and listen for the return page inside the frame.
  useEffect(() => {
    if (step !== 'pay' || !checkout) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const r = await api<{ status: string }>(
          `/payments/status?OrderMerchantReference=${encodeURIComponent(checkout.merchantRef)}`,
        );
        if (!live) return;
        if (r.status === 'COMPLETED') return void paid();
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
  }, [step, checkout]);

  const paid = async () => {
    await refresh();
    setStep('done');
  };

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
      await reload();
      await refresh();
      if (mode === 'mine') setStep('mine');
      else if (r.pass.unlocked) onUnlocked();
      else setStep('plans');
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
    plans: 'Choose a pass',
    pay: 'Pay with Mobile Money or card',
    done: 'Your pass is active',
    failed: 'The payment did not go through',
    mine: 'My pass',
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="pass-dialog-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current && step !== 'pay') onClose();
      }}
      className={cn(
        'mx-0 mt-auto mb-0 max-h-[94dvh] w-full max-w-none overflow-hidden rounded-t-[22px] bg-white p-0 text-ink backdrop:bg-[#0a0a0a]/45 backdrop:backdrop-blur-[3px] open:animate-[review-pop_200ms_cubic-bezier(0.23,1,0.32,1)] motion-reduce:open:animate-none sm:m-auto sm:rounded-[22px]',
        step === 'pay' ? 'sm:w-[min(720px,calc(100vw-32px))]' : 'sm:w-[min(460px,calc(100vw-32px))]',
      )}
    >
      {/* Content only while open, so the hidden form never sits on every page (labels, autofill). */}
      {mode && (
        <div className="flex max-h-[94dvh] flex-col">
          <div className="on-green flex items-center gap-3 bg-[#0f3f22] px-4 py-3 text-white sm:px-5">
            {(step === 'code' ||
              step === 'pay' ||
              step === 'failed' ||
              (step === 'plans' && mode === 'mine')) && (
              <button
                type="button"
                onClick={() => setStep(step === 'code' ? 'phone' : step === 'plans' ? 'mine' : 'plans')}
                aria-label="Back"
                className="grid size-10 shrink-0 place-items-center rounded-full text-white/90 hover:bg-white/10"
              >
                <ArrowLeft className="size-5" aria-hidden />
              </button>
            )}
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange text-on-orange">
              {step === 'mine' ? (
                <Ticket className="size-[18px]" aria-hidden />
              ) : (
                <Lock className="size-[18px]" aria-hidden />
              )}
            </span>
            <h2 id="pass-dialog-title" className="min-w-0 flex-1 text-[17px] font-[800] text-white">
              {title[step]}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid size-10 shrink-0 place-items-center rounded-full text-white/90 hover:bg-white/10"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
            <FormAlert>{error}</FormAlert>

            {step === 'phone' && sms === false && (
              <form onSubmit={signInWithPassword} className="space-y-4">
                <p className="text-[14px] leading-relaxed text-muted">
                  {mode === 'mine'
                    ? 'Log in with your phone number and password.'
                    : 'Get a pass to open full school profiles: fees, contacts, results, reviews and Compare. Enter your phone number and a password. New here? The password you type becomes yours.'}
                </p>
                <label className="block">
                  <span className="mb-1.5 block text-[14px] font-semibold">Phone number</span>
                  <Input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    autoFocus
                    required
                    placeholder="07XX XXX XXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[14px] font-semibold">Password</span>
                  <Input
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-describedby="pass-pw-hint"
                  />
                  <span id="pass-pw-hint" className="mt-1 block text-[12.5px] text-muted">
                    New: at least 8 characters with a letter and a number.
                  </span>
                </label>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={busy || phone.trim().length < 9 || password.length < 1}
                >
                  {busy ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <KeyRound className="size-4" aria-hidden />
                  )}
                  Continue
                </Button>
              </form>
            )}

            {step === 'phone' && sms === null && <p className="text-muted">Loading…</p>}

            {step === 'phone' && sms === true && (
              <form onSubmit={sendCode} className="space-y-4">
                <p className="text-[14px] leading-relaxed text-muted">
                  {mode === 'mine'
                    ? 'Enter the phone number you paid with. We will send you a code by SMS.'
                    : 'Get a pass to open full school profiles: fees, contacts, results, reviews and Compare. Start with your phone number. We will send you a code by SMS.'}
                </p>
                <label className="block">
                  <span className="mb-1.5 block text-[14px] font-semibold">Phone number</span>
                  <Input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    autoFocus
                    required
                    placeholder="07XX XXX XXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>
                <Button type="submit" className="w-full" disabled={busy || phone.trim().length < 9}>
                  {busy ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <Smartphone className="size-4" aria-hidden />
                  )}
                  Send code
                </Button>
              </form>
            )}

            {step === 'code' && (
              <form onSubmit={verify} className="space-y-4">
                <p className="text-[14px] text-muted">
                  We sent a 6-digit code to <strong className="text-ink">{masked}</strong>.
                </p>
                <label className="block">
                  <span className="mb-1.5 block text-[14px] font-semibold">Code</span>
                  <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    maxLength={6}
                    pattern="\d{6}"
                    className="text-center text-[20px] font-bold tracking-[0.4em]"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </label>
                <Button type="submit" className="w-full" disabled={busy || code.length !== 6}>
                  {busy ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <KeyRound className="size-4" aria-hidden />
                  )}
                  Continue
                </Button>
                <button
                  type="button"
                  onClick={() => sendCode()}
                  disabled={busy}
                  className="min-h-11 w-full text-[14px] font-semibold text-navy underline"
                >
                  Send a new code
                </button>
              </form>
            )}

            {step === 'plans' && (
              <div className="space-y-4">
                <p className="text-[14px] text-muted">
                  One pass opens every school, university and college profile, and Compare, until it ends.
                  {info?.accessUntil &&
                    ` A new pass starts when your current one ends (${when(info.accessUntil)}).`}
                </p>
                {!plans ? (
                  <p className="text-muted">Loading…</p>
                ) : (
                  <fieldset className="grid gap-2">
                    <legend className="sr-only">Pass</legend>
                    {plans.map((p) => (
                      <label
                        key={p.code}
                        className={cn(
                          'flex min-h-14 cursor-pointer items-center gap-3 rounded-[14px] border-2 px-4 py-3 transition-colors',
                          choice === p.code
                            ? 'border-orange bg-[#fff7ec]'
                            : 'border-line hover:border-ink/20',
                        )}
                      >
                        <input
                          type="radio"
                          name="pass"
                          value={p.code}
                          checked={choice === p.code}
                          onChange={() => setChoice(p.code)}
                          className="size-4 accent-[#14532d]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-bold">{p.name}</span>
                          <span className="block text-[13px] text-muted">
                            {p.days === 1 ? '24 hours' : `${p.days} days`} of full access
                          </span>
                        </span>
                        <strong className="text-[16px] font-[800] whitespace-nowrap tabular-nums">
                          {ugx(p.priceUGX)}
                        </strong>
                      </label>
                    ))}
                  </fieldset>
                )}
                <Button className="w-full" size="lg" disabled={busy || !plans} onClick={pay}>
                  {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  Pay {plans ? ugx(plans.find((p) => p.code === choice)?.priceUGX ?? 0) : ''}
                </Button>
                <p className="text-center text-[12px] text-muted">
                  Secure payment by Pesapal: MTN / Airtel Mobile Money or card.
                </p>
              </div>
            )}

            {step === 'pay' && checkout && (
              <div className="space-y-3">
                <iframe
                  src={checkout.redirectUrl}
                  title="Pesapal payment"
                  className="h-[min(620px,70dvh)] w-full rounded-[12px] border border-line bg-white"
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
              <div className="space-y-4 text-center">
                <CheckCircle2 className="mx-auto size-12 text-ok" aria-hidden />
                <p className="text-[15px]">
                  Payment received. You can open every profile
                  {info?.active ? ` until ${when(info.active.endsAt)}` : ''}.
                </p>
                <Button
                  className="w-full"
                  size="lg"
                  autoFocus
                  onClick={mode === 'gate' ? onUnlocked : () => setStep('mine')}
                >
                  {mode === 'gate' ? 'Continue' : 'See my pass'}
                </Button>
              </div>
            )}

            {step === 'failed' && (
              <div className="space-y-4 text-center">
                <XCircle className="mx-auto size-12 text-bad" aria-hidden />
                <p className="text-[15px]">
                  No money was taken. You can try again with another number or method.
                </p>
                <Button className="w-full" onClick={() => setStep('plans')}>
                  Try again
                </Button>
              </div>
            )}

            {step === 'mine' && <MyPass info={info} onBuy={() => setStep('plans')} />}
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
            <p className="flex items-center gap-2 text-[15px] font-bold">
              <CheckCircle2 className="size-5" aria-hidden /> {info.active.name} active
            </p>
            <p className="mt-1 text-[14px]">
              Open every profile until <strong>{when(info.accessUntil ?? info.active.endsAt)}</strong>.
            </p>
          </>
        ) : (
          <>
            <p className="flex items-center gap-2 text-[15px] font-bold">
              <Clock className="size-5" aria-hidden /> No active pass
            </p>
            <p className="mt-1 text-[14px] text-muted">
              Search is free. A pass opens full profiles and Compare.
            </p>
          </>
        )}
      </div>
      <Button className="w-full" onClick={onBuy}>
        {info.active ? 'Add more time' : 'Get a pass'}
      </Button>

      <section aria-labelledby="pass-payments">
        <h3 id="pass-payments" className="mb-2 text-[14px] font-bold">
          Payments
        </h3>
        {info.payments.length === 0 ? (
          <p className="text-[14px] text-muted">No payments yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-[14px] border border-line">
            {info.payments.map((p) => {
              const s = STATUS[p.status];
              return (
                <li key={p.id} className="flex items-start gap-3 px-3 py-2.5 text-[13px]">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">
                      {p.name} · {ugx(p.totalUGX)}
                    </span>
                    <span className="block text-muted">
                      {when(p.paidAt ?? p.createdAt)}
                      {p.method ? ` · ${p.method}` : ''}
                      {p.status === 'PAID' && p.endsAt ? ` · until ${when(p.endsAt)}` : ''}
                    </span>
                    <span className="block text-[12px] text-muted">Ref {p.merchantRef}</span>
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
