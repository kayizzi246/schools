'use client';

import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Landmark,
  Mail,
  Phone,
  Plus,
  School,
  Search,
  SearchX,
  Smartphone,
  UserRound,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SiteContent } from '@edu/shared';
import type { Manageable } from '@/components/access/manage-button';
import { AuthHeading, authSubmit } from '@/components/auth/auth-ui';
import { ShimmerRow } from '@/components/auth/auth-loading';
import { FieldBox } from '@/components/auth/field-box';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { api } from '@/lib/api';
import { contactHref } from '@/lib/contact';
import { displayPhone } from '@/lib/format';
import { planStep } from '@/lib/onboarding';
import { cn } from '@/lib/utils';
import { waLink } from '@/lib/whatsapp';

export type Contacts = Pick<SiteContent, 'email' | 'phone' | 'whatsapp'>;
interface Numbers {
  sms: boolean;
  numbers: { ref: string; hint: string }[];
}

const icon = 'grid size-11 shrink-0 place-items-center rounded-[10px] bg-[#e6f4ea] text-[#14532d]';
const quiet =
  'inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-[10px] text-[16px] font-semibold text-navy hover:underline';

/**
 * Sign-up for a school that is here already (owner, 2026-12-29): find it, pick one of its phone numbers, type the SMS
 * code, then choose a plan or start free. The numbers show only their last digits: some of them are private.
 */
export function FindListing({
  only,
  claim,
  contacts,
  plan = '',
  onAdd,
  onBack,
}: {
  /** A link that says what they run: "school" or "institution" words. */
  only?: Manageable['kind'];
  /** "Claim this school" on its page: its id, straight to its numbers. */
  claim?: string;
  contacts: Contacts;
  /** The plan picked on the prices page: they go on to its payment. */
  plan?: string;
  /** Not here: the normal questions, with the name they typed. */
  onAdd: (name: string) => void;
  onBack: () => void;
}) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ q: string; list: Manageable[] } | null>(null);
  const [pick, setPick] = useState<Manageable | null>(null);
  const [numbers, setNumbers] = useState<Numbers | null>(null);
  const [number, setNumber] = useState<Numbers['numbers'][number] | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  /** The card that was tapped: it shimmers until the answer is here. */
  const [busy, setBusy] = useState('');
  const [opening, setOpening] = useState(Boolean(claim));
  const { pending, error, run, setError } = useSubmit();
  const box = useRef<HTMLDivElement>(null);
  const screen = number ? 'code' : pick ? 'numbers' : 'search';
  const term = q.trim();
  const what = (pick?.kind ?? only) === 'institution' ? 'institution' : 'school';

  // A new screen: to its first field with a mouse, to the title on touch screens (no keyboard jumps up).
  useEffect(() => {
    const field = window.matchMedia('(pointer: fine)').matches && box.current?.querySelector('input');
    (field || box.current?.querySelector<HTMLElement>('h1'))?.focus();
  }, [screen]);

  useEffect(() => {
    if (term.length < 2) return setFound(null);
    let stale = false;
    const t = setTimeout(() => {
      api<Manageable[]>(`/auth/claim/find?${new URLSearchParams({ q: term })}`)
        .then((list) => {
          if (stale) return;
          setFound({ q: term, list });
          setError(null);
        })
        .catch(() => !stale && setError('We could not search. Check your internet and try again.'));
    }, 300);
    return () => {
      stale = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setError never changes what is searched
  }, [term]);

  const choose = async (l: Manageable) => {
    const r = await run(() =>
      api<Numbers>('/auth/claim/numbers', { method: 'POST', json: { kind: l.kind, id: l.id } }),
    );
    if (!r) return;
    setNumbers(r);
    setPick(l);
  };
  useEffect(() => {
    if (!claim) return;
    let stale = false;
    void (async () => {
      const [l] = await api<Manageable[]>(`/auth/claim/find?${new URLSearchParams({ id: claim })}`).catch(
        () => [],
      );
      if (stale) return;
      if (l) await choose(l);
      setOpening(false); // not found: they look for it by name
    })();
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the school in the link
  }, [claim]);
  const send = async (n: Numbers['numbers'][number]) => {
    const ok = await run(() =>
      api('/auth/claim/code', { method: 'POST', json: { kind: pick!.kind, id: pick!.id, ref: n.ref } }),
    );
    if (!ok) return;
    setSent(number?.ref === n.ref);
    setCode('');
    setNumber(n);
  };
  const enter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pick || !number || pending) return;
    const ok = await run(() =>
      api('/auth/claim', {
        method: 'POST',
        json: { kind: pick.kind, id: pick.id, ref: number.ref, code, name: name.trim() },
      }),
    );
    // A full page load, so every part of the site sees the new login.
    if (ok) window.location.href = planStep(pick.kind, plan);
  };
  const back = () => {
    setError(null);
    if (number) return setNumber(null);
    if (pick) return setPick(null);
    onBack();
  };

  /** The list on the screen belongs to the words before these. */
  const searching = term.length >= 2 && found?.q !== term && !error;
  const nothing = found && !found.list.length;
  const [title, text] = opening
    ? ['One moment…', 'We open your page.']
    : screen === 'code'
      ? ['Type the code', `Sent by SMS to ${number!.hint}`]
      : screen === 'numbers'
        ? numbers?.numbers.length
          ? ['Which number is yours?', 'We send a code to it.']
          : ['We help you', 'Our team opens it for you.']
        : [only === 'institution' ? 'Find your institution' : 'Find your school', 'Type its name.'];

  return (
    <div ref={box}>
      <button
        type="button"
        onClick={back}
        className="mb-6 -ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[9px] px-2 text-[16px] font-semibold text-ink hover:bg-page"
      >
        <ArrowLeft className="size-[18px]" aria-hidden /> Back
      </button>
      <AuthHeading title={title} text={text} />
      <div className="mt-6 space-y-4">
        <FormAlert>{error}</FormAlert>

        {opening && (
          <div role="status" aria-label="Loading">
            <ShimmerRow />
          </div>
        )}
        {!opening && screen === 'search' && (
          <>
            <FieldBox icon={Search}>
              <Input
                type="search"
                aria-label={only === 'institution' ? 'Name of your institution' : 'Name of your school'}
                autoComplete="off"
                maxLength={120}
                placeholder={
                  only === 'institution' ? 'e.g. Hilltop University' : 'e.g. Hilltop Primary School'
                }
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </FieldBox>
            <p role="status" className="sr-only">
              {found && !searching ? (nothing ? 'Not found' : `${found.list.length} found`) : ''}
            </p>
            {searching && (
              <div role="status" aria-label="Searching" className="grid gap-2.5">
                <ShimmerRow />
                <ShimmerRow />
                <ShimmerRow />
              </div>
            )}
            {!searching && found && found.list.length > 0 && (
              <>
                <ul className="grid gap-2.5">
                  {found.list.map((l) => (
                    <li key={l.id}>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => {
                          setBusy(l.id);
                          void choose(l);
                        }}
                        className={cn('ob-role group', pending && busy === l.id && 'shimmer-band')}
                      >
                        <Named l={l} />
                        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => onAdd(term)} className={quiet}>
                  <Plus className="size-5" aria-hidden /> Not in the list? Add my {what}
                </button>
              </>
            )}
            {!searching && nothing && (
              <section className="rounded-[18px] bg-[#e6f4ea] p-6 text-center text-[#14532d]">
                <span className="mx-auto grid size-16 place-items-center rounded-full bg-white">
                  <SearchX className="size-8" strokeWidth={1.75} aria-hidden />
                </span>
                <h2 className="mt-4 text-[23px] leading-tight font-[800] tracking-[-0.02em]">
                  {what === 'school' ? 'School' : 'Institution'} not found
                </h2>
                <p className="mt-1.5 text-[16px] break-words">
                  “{found.q}” is not here yet. Add it now, it is free.
                </p>
                <Button variant="navy" className={`${authSubmit} mt-5`} onClick={() => onAdd(found.q)}>
                  <Plus className="size-5" aria-hidden /> Add my {what}
                </Button>
              </section>
            )}
          </>
        )}

        {screen === 'numbers' && pick && (
          <>
            <Picked l={pick} />
            {numbers && numbers.numbers.length > 0 ? (
              <ul className="grid gap-2.5">
                {numbers.numbers.map((n) => (
                  <li key={n.ref}>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setBusy(n.ref);
                        void send(n);
                      }}
                      className={cn('ob-role group', pending && busy === n.ref && 'shimmer-band')}
                    >
                      <span className={icon}>
                        <Smartphone className="size-[22px]" strokeWidth={1.75} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1 text-[19px] font-[800] text-ink tabular-nums">
                        <span className="sr-only">
                          Number ending in {n.hint.replace(/^.*•/, '').replace(' ', '')}
                        </span>
                        <span aria-hidden>{n.hint}</span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[16px] font-bold text-navy">
                        Send code <ChevronRight className="size-5" aria-hidden />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[16px] text-ink">
                {numbers?.sms ? 'It has no mobile number yet.' : 'We cannot send codes right now.'}
              </p>
            )}
            <Talk
              c={contacts}
              name={pick.name}
              title={numbers?.numbers.length ? 'None of these is yours?' : undefined}
            />
            {/* They call us (owner, 2026-12-30). Without a number of ours to call, we call them. */}
            {!contacts.phone && !contacts.whatsapp && <CallMe key={pick.id} l={pick} />}
          </>
        )}

        {screen === 'code' && pick && (
          <form method="post" onSubmit={enter} className="space-y-4">
            <Picked l={pick} />
            <FormAlert tone="success">{sent && !error ? 'A new code is on its way.' : null}</FormAlert>
            <div>
              <Label htmlFor="claim-code">Code</Label>
              <Input
                id="claim-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                className="text-center text-2xl tracking-[0.5em]"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>
            <div>
              <Label htmlFor="claim-name">Your name</Label>
              <FieldBox icon={UserRound}>
                <Input
                  id="claim-name"
                  autoComplete="name"
                  maxLength={80}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </FieldBox>
            </div>
            <Button
              type="submit"
              variant="navy"
              className={cn(authSubmit, pending && 'shimmer-band')}
              disabled={pending || code.length !== 6 || name.trim().length < 2}
            >
              {pending ? 'One moment…' : 'Continue'}
              {!pending && <ArrowRight className="size-5" aria-hidden />}
            </Button>
            <Button variant="link" onClick={() => void send(number!)} disabled={pending} className="w-full">
              Send again
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

/** They leave their name and number and we call them: only while Dashboard → Website has no number to call. */
function CallMe({ l }: { l: Manageable }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [done, setDone] = useState(false);
  const { pending, error, fieldErrors, run } = useSubmit();
  if (done)
    return (
      <FormAlert tone="success">Thank you. We call you on {phone.trim()}. Keep your phone near.</FormAlert>
    );
  return (
    <form
      method="post"
      className="space-y-3 rounded-[18px] border border-line p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await run(() =>
          api('/auth/claim/call', { method: 'POST', json: { kind: l.kind, id: l.id, name, phone } }),
        );
        if (ok) setDone(true);
      }}
    >
      <h2 className="text-[18px] font-[800] text-ink">We call you</h2>
      <FormAlert>{fieldErrors?.name ?? fieldErrors?.phone ?? error}</FormAlert>
      <div>
        <Label htmlFor="call-name">Your name</Label>
        <FieldBox icon={UserRound}>
          <Input
            id="call-name"
            autoComplete="name"
            maxLength={60}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </FieldBox>
      </div>
      <div>
        <Label htmlFor="call-phone">Your phone number</Label>
        <FieldBox icon={Smartphone}>
          <Input
            id="call-phone"
            type="tel"
            autoComplete="tel"
            placeholder="0772 123456"
            maxLength={20}
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </FieldBox>
      </div>
      <Button type="submit" variant="navy" className={authSubmit} disabled={pending}>
        {pending ? 'One moment…' : 'Call me'}
      </Button>
    </form>
  );
}

function Named({ l }: { l: Manageable }) {
  const Icon = l.kind === 'school' ? School : Landmark;
  return (
    <>
      <span className={icon}>
        <Icon className="size-[22px]" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[18px] leading-tight font-[800] break-words text-ink">{l.name}</span>
        <span className="mt-1 block text-[14.5px] font-[600] text-muted">{l.district}</span>
      </span>
    </>
  );
}

const Picked = ({ l }: { l: Manageable }) => (
  <div className="flex items-center gap-3.5 rounded-[14px] bg-page p-3.5">
    <Named l={l} />
  </div>
);

/**
 * Our team can put their number on the school: call or WhatsApp, side by side, each with a small moving picture
 * (owner, 2026-12-30). Only what is filled in under Dashboard → Website shows; with just an email, one button for it.
 */
function Talk({ c, name, title }: { c: Contacts; name: string; title?: string }) {
  const text = `Hello, I work at ${name}. Please add my phone number to its page.`;
  const href = contactHref(c, text);
  if (!href) return null; // no contacts filled in yet
  return (
    <section aria-label="Talk to us" className="pt-1">
      {title && <p className="text-[16px] font-[800] text-ink">{title}</p>}
      <p className="text-[15px] text-muted">Our team adds your number.</p>
      {c.phone || c.whatsapp ? (
        <div className="mt-3 grid auto-cols-fr grid-flow-col gap-3">
          {c.phone && (
            <a href={`tel:${c.phone}`} className="talk-tile bg-[#14532d]">
              <span className="talk-pic" aria-hidden>
                <span className="talk-ring" />
                <span className="talk-ring talk-ring-2" />
                <span className="talk-disc bg-orange text-on-orange">
                  <Phone className="talk-phone size-7 fill-current" strokeWidth={1.5} />
                </span>
              </span>
              <span className="text-[18px] leading-tight font-[800]">Call us</span>
              <span className="text-[14.5px] tabular-nums">{displayPhone(c.phone)}</span>
            </a>
          )}
          {c.whatsapp && (
            <a
              href={waLink(c.whatsapp, text)}
              target="_blank"
              rel="noopener noreferrer"
              className="talk-tile bg-[#15803d]"
            >
              <span className="talk-pic" aria-hidden>
                <span className="talk-disc talk-hop bg-white text-[#15803d]">
                  <WhatsAppIcon className="size-8" />
                </span>
                <span className="talk-bubble">
                  <i />
                  <i />
                  <i />
                </span>
              </span>
              <span className="text-[18px] leading-tight font-[800]">WhatsApp us</span>
              <span className="text-[14.5px] tabular-nums">{displayPhone(c.whatsapp)}</span>
            </a>
          )}
        </div>
      ) : (
        <a href={href} className="talk-tile mt-3 bg-[#14532d]">
          <Mail className="size-7" aria-hidden />
          <span className="text-[18px] font-[800]">Email us</span>
        </a>
      )}
    </section>
  );
}
