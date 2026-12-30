'use client';

import { useEffect, useRef } from 'react';
import { Check, Loader2, Lock, ShieldCheck, type LucideIcon } from 'lucide-react';
import { mobileNetwork } from '@edu/shared';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { ugx } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * The parts every payment pop-up is made of (owner, 2026-12-17: they all look like the pass pop-up): the green side
 * with what you get, the step bars, the rows to choose from, the pay button and the Pesapal frame.
 */
export interface Checkout {
  redirectUrl: string;
  merchantRef: string;
}

/** The one main button of a payment pop-up. */
export const BIG = 'min-h-14 w-full rounded-full text-[17px]';

/** Pop-up with two sides from 1024px; a sheet from the bottom on phones. */
export const TWO_SIDES =
  'lg:grid lg:min-h-[min(620px,94dvh)] lg:grid-cols-[46fr_54fr] lg:grid-rows-[minmax(0,1fr)]';

/** The green side: what you get. On phones only the title and the names, so the form stays in view. */
export function PaySide({
  pill,
  title,
  line,
  items,
  foot,
  hideOnPhone,
}: {
  pill: string;
  title: string;
  line: string;
  items: { icon: LucideIcon; title: string; text?: string }[];
  foot: string;
  hideOnPhone: boolean;
}) {
  return (
    <div
      className={cn(
        'on-green shrink-0 flex-col bg-hero px-4 py-3 text-white sm:px-6 lg:flex lg:overflow-y-auto lg:p-6',
        hideOnPhone ? 'hidden' : 'flex',
      )}
    >
      <p className="inline-flex items-center gap-2 self-start rounded-full bg-white/12 px-3 py-1 text-[13px] font-semibold tracking-[0.08em] text-white uppercase">
        <span className="size-1.5 rounded-full bg-orange" aria-hidden />
        {pill}
      </p>
      <p className="mt-2.5 font-heading text-[20px] leading-tight font-[800] tracking-tight text-white lg:mt-3 lg:text-[26px]">
        {title}
      </p>
      <p className="mt-1.5 hidden text-[15px] leading-relaxed text-white/85 lg:block">{line}</p>
      {/* Phones: the names only, so they still know what they pay for. */}
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 lg:hidden">
        {items.slice(0, 4).map((i) => (
          <li key={i.title} className="inline-flex items-center gap-1.5 text-[14.5px] font-semibold">
            <Check className="size-4 text-[#ffc46e]" strokeWidth={3} aria-hidden /> {i.title}
          </li>
        ))}
      </ul>
      <ul className="my-auto hidden gap-2.5 py-5 lg:grid">
        {items.map(({ icon: Icon, title: name, text }) => (
          <li
            key={name}
            className="flex items-center gap-3.5 rounded-[16px] border border-white/10 bg-white/8 px-3.5 py-3"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-white/12 text-[#ffc46e]">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-bold">{name}</span>
              {text && <span className="block text-[14.5px] leading-snug text-white/85">{text}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="hidden items-center gap-2 text-[14.5px] text-white/85 lg:flex">
        <ShieldCheck className="size-[18px] shrink-0 text-[#ffc46e]" aria-hidden />
        {foot}
      </p>
    </div>
  );
}

/** "Step 1 of 2 · …" with two bars. */
export function StepBars({ step, text, className }: { step: 1 | 2; text: string; className?: string }) {
  return (
    <div className={cn('mb-4', className)}>
      <p className="text-[14.5px] text-muted">
        Step {step} of 2 · {text}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-1.5" aria-hidden>
        <span className="h-1.5 rounded-full bg-navy" />
        <span className={cn('h-1.5 rounded-full transition-colors', step === 1 ? 'bg-line' : 'bg-navy')} />
      </div>
    </div>
  );
}

/** One thing to pay for, as a row with a round tick. */
export function ChoiceRow({
  group,
  value,
  checked,
  onChoose,
  name,
  badge,
  note,
  priceUGX,
  under,
}: {
  group: string;
  value: string;
  checked: boolean;
  onChoose: () => void;
  name: React.ReactNode;
  badge?: string;
  note: React.ReactNode;
  priceUGX: number;
  under?: string;
}) {
  return (
    <label className="relative flex min-h-[72px] cursor-pointer items-center gap-3 rounded-[16px] border-2 border-line px-4 py-3 transition-colors hover:border-navy/40 has-checked:border-navy has-checked:bg-[#eff7f1] has-focus-visible:ring-4 has-focus-visible:ring-[#2a7a4f]/25">
      <input
        type="radio"
        name={group}
        value={value}
        checked={checked}
        onChange={onChoose}
        className="peer absolute inset-0 size-full cursor-pointer opacity-0"
      />
      <span
        className="grid size-[22px] shrink-0 place-items-center rounded-full border-2 border-[#8a95a1] text-transparent peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white"
        aria-hidden
      >
        <Check className="size-3.5" strokeWidth={3} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[17px] leading-snug font-[800]">
          {name}
          {badge && (
            <span className="rounded-full bg-navy px-2 py-0.5 text-[12.5px] font-semibold text-white">
              {badge}
            </span>
          )}
        </span>
        <span className="block text-[14.5px] font-semibold text-muted">{note}</span>
      </span>
      <span className="text-right whitespace-nowrap tabular-nums">
        <strong className="block text-[18px] font-[800]">{ugx(priceUGX)}</strong>
        {under && <span className="block text-[13.5px] text-muted">{under}</span>}
      </span>
    </label>
  );
}

/**
 * Which network to choose on Pesapal's page, read from the number of the account. Only a hint: Pesapal's page is
 * theirs, and the person may pay from another number. `otherwise` is said for a number of another network.
 */
function NetworkHint({ where, otherwise }: { where: string; otherwise?: string }) {
  const { user } = useAuth();
  const network = user && mobileNetwork(user.phone);
  if (!network) return otherwise ? <p>{otherwise}</p> : null;
  return (
    <p className="rounded-[12px] bg-[#eff7f1] px-3.5 py-2.5 text-center text-[14.5px] leading-snug text-ink">
      <strong>{network === 'MTN' ? 'MTN' : 'Airtel'} number:</strong> choose{' '}
      <strong>{network === 'MTN' ? 'MTN MoMo' : 'Airtel Money'}</strong> {where}
    </p>
  );
}

/** "Pay UGX …" and, under it, the ways to pay. */
export function PayButton({
  priceUGX,
  busy,
  disabled,
  onPay,
  promise,
}: {
  priceUGX?: number;
  busy: boolean;
  disabled?: boolean;
  onPay: () => void;
  /** Ends the line "Secured by Pesapal · …". */
  promise: string;
}) {
  return (
    <>
      <Button className={cn(BIG, 'font-[800]')} disabled={busy || disabled} onClick={onPay}>
        {busy ? (
          <Loader2 className="size-5 animate-spin" aria-hidden />
        ) : (
          <Lock className="size-[18px]" aria-hidden />
        )}
        Pay {priceUGX === undefined ? '' : ugx(priceUGX)}
      </Button>
      <div className="space-y-3 text-center text-[14px] text-muted">
        <NetworkHint
          where="next"
          otherwise="Next: choose MoMo, Airtel Money or card, then approve on your phone."
        />
        <p className="flex flex-wrap justify-center gap-1.5 text-[13px] font-bold">
          <span className="rounded-[7px] bg-[#ffcb05] px-2.5 py-1 text-[#1c2733]">MTN MoMo</span>
          <span className="rounded-[7px] bg-[#d90000] px-2.5 py-1 text-white">Airtel Money</span>
          <span className="rounded-[7px] bg-navy px-2.5 py-1 text-white">Visa · Mastercard</span>
        </p>
        <p className="flex items-center justify-center gap-1.5">
          <ShieldCheck className="size-4 shrink-0" aria-hidden />
          Secured by Pesapal · {promise}
        </p>
      </div>
    </>
  );
}

/**
 * iPhones zoom the whole screen into a field with letters under 16px, and Pesapal's fields are. We cannot restyle their
 * page, but Safari does not zoom while our page says maximum-scale=1. Only on iPhone / iPad (there, zooming with two
 * fingers still works; Android would lose it, and does not zoom into fields anyway) and only while Pesapal is open.
 */
function useNoFieldZoom() {
  useEffect(() => {
    const apple =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // an iPad says it is a Mac
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!apple || !meta) return;
    const before = meta.content;
    meta.content = `${before}, maximum-scale=1`;
    return () => {
      meta.content = before;
    };
  }, []);
}

/** The Pesapal page inside the pop-up. */
export function PesapalFrame({ url }: { url: string }) {
  useNoFieldZoom();
  return (
    <div className="mt-3 space-y-3">
      <NetworkHint where="below" />
      <iframe
        src={url}
        title="Pesapal payment"
        className="h-[min(560px,62dvh)] w-full rounded-[14px] border border-line bg-white"
      />
      <p role="status" className="flex items-center gap-2 text-[14px] text-muted">
        <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
        With Mobile Money, approve the prompt on your phone. This window updates by itself.
      </p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="block text-[14px] font-semibold text-navy underline"
      >
        Payment page not showing? Open it in a new tab
      </a>
    </div>
  );
}

/**
 * While Pesapal is open (`checkout` set): ask our API every 4 seconds, and at once when the return page inside the
 * frame reports back (`edu-payment` message).
 */
export function usePaymentWatch(checkout: Checkout | null, onPaid: () => void, onFailed: () => void) {
  const done = useRef({ onPaid, onFailed });
  useEffect(() => {
    done.current = { onPaid, onFailed };
  });
  const ref = checkout?.merchantRef;
  useEffect(() => {
    if (!ref) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    let tick = 0;
    const check = async () => {
      try {
        const r = await api<{ status: string }>(
          `/payments/status?OrderMerchantReference=${encodeURIComponent(ref)}`,
        );
        if (!live) return;
        if (r.status === 'COMPLETED') return done.current.onPaid();
        if (r.status === 'FAILED' || r.status === 'INVALID') return done.current.onFailed();
      } catch {
        /* try again on the next tick */
      }
      // Quick checks while the buyer approves on the phone, then slower (owner, 2026-12-18: payments very fast).
      tick++;
      if (live) timer = setTimeout(() => void check(), tick < 40 ? 1500 : 4000);
    };
    const onMessage = (e: MessageEvent<{ type?: string }>) => {
      if (e.origin === window.location.origin && e.data?.type === 'edu-payment') {
        clearTimeout(timer);
        void check();
      }
    };
    window.addEventListener('message', onMessage);
    timer = setTimeout(() => void check(), 1500);
    return () => {
      live = false;
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
    };
  }, [ref]);
}
