'use client';

import { Ban, Check, MessageSquareText, Pause, Play, Send, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  SCHOOL_LEVELS,
  SMS_AGREED_HOW,
  SMS_AGREED_LABEL,
  SMS_MAX_PARTS,
  fillSms,
  plainSms,
  smsParts,
  type SmsAudience,
} from '@edu/shared';
import { CheckGroup, SelectField, TextField } from '@/components/dashboard/fields';
import {
  ConfirmButton,
  Empty,
  Kpi,
  KpiGrid,
  LoadError,
  Loading,
  PageHeader,
  Panel,
  Toast,
} from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { date, label, ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { cn } from '@/lib/utils';
import { DeleteButton, DeleteDialog } from './delete-listing';

interface Overview {
  smsOn: boolean;
  hours: { from: number; to: number };
  price: { ugx: number; real: boolean };
  agreed: number;
  stopped: number;
  stopLine: string;
  templates: { key: string; name: string; when: string; text: string }[];
  campaigns: {
    id: string;
    body: string;
    status: 'SENDING' | 'PAUSED' | 'DONE' | 'CANCELLED';
    note: string | null;
    createdAt: string;
    waiting: number;
    sent: number;
    failed: number;
    stopped: number;
    costUGX: number;
  }[];
}
interface Count {
  people: number;
  agreed: number;
  stopped: number;
  sms: number;
  costUGX: number;
  allSms: number;
  allCostUGX: number;
}

const START: SmsAudience = {
  kind: 'SCHOOL',
  districts: [],
  levels: [],
  account: 'ANY',
  plan: 'ANY',
  numbers: ['MAIN'],
};
const STATUS = {
  SENDING: ['blue', 'Sending'],
  PAUSED: ['amber', 'Paused'],
  DONE: ['green', 'Sent'],
  CANCELLED: ['red', 'Stopped'],
} as const;
const n = (x: number) => x.toLocaleString('en-US');

/** Dashboard → Marketing (owner, 2026-12-29): news by SMS to schools, with the price before anything is sent. */
export function AdminMarketing() {
  const { data, error, loading, reload } = useApi<Overview>('/admin/marketing');
  const sending = data?.campaigns.some((c) => c.status === 'SENDING');
  // The numbers move while a message goes out.
  useEffect(() => {
    if (!sending) return;
    const t = setInterval(() => void reload(), 15_000);
    return () => clearInterval(t);
  }, [sending, reload]);
  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={() => void reload()} />;
  return (
    <>
      <PageHeader title="Marketing" intro="Send one SMS to many schools. You see the cost first." />
      <div className="space-y-4">
        {!data.smsOn && (
          <FormAlert tone="info">SMS is switched off on this server. You can still see the cost.</FormAlert>
        )}
        <KpiGrid>
          <Kpi label="Agreed to get SMS" value={n(data.agreed)} />
          <Kpi label="Said stop" value={n(data.stopped)} />
          <Kpi
            label="One SMS costs"
            value={ugx(data.price.ugx)}
            hint={data.price.real ? 'Your real price, from the last ones sent' : 'EgoSMS price list'}
          />
        </KpiGrid>
        <Compose data={data} reload={() => void reload()} />
        <Sent list={data.campaigns} reload={() => void reload()} />
        <StopNumber onDone={() => void reload()} />
      </div>
    </>
  );
}

function Compose({ data, reload }: { data: Overview; reload: () => void }) {
  const lists = useApi<{ districts: { slug: string; name: string }[] }>('/lists');
  const [body, setBody] = useState(data.templates[0]?.text ?? '');
  const [who, setWho] = useState<SmsAudience>(START);
  const [count, setCount] = useState<Count | null>(null);
  const [again, setAgain] = useState(0);
  const [ok, setOk] = useState<string | null>(null);
  const { pending, error, run } = useSubmit();
  const set = (p: Partial<SmsAudience>) => setWho((w) => ({ ...w, ...p }));

  const query = JSON.stringify({ audience: who, body });
  useEffect(() => {
    let stale = false;
    const t = setTimeout(() => {
      api<Count>('/admin/marketing/count', { method: 'POST', json: JSON.parse(query) as object })
        .then((c) => !stale && setCount(c))
        .catch(() => !stale && setCount(null));
    }, 350);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [query, again]);

  const example = `${fillSms(plainSms(body), { school: 'Hilltop Primary School', district: 'Wakiso' })}\n${data.stopLine}`;
  const size = smsParts(example);
  const tooLong = size.parts > SMS_MAX_PARTS;
  const act = async (path: string, json: object, done: (r: { people?: number }) => string) => {
    setOk(null);
    const r = await run(() => api<{ people?: number }>(`/admin/marketing/${path}`, { method: 'POST', json }));
    if (!r) return;
    setOk(done(r));
    reload();
  };

  return (
    <>
      <Panel title="1. The message" subtitle="Pick one, then change the words if you like.">
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {data.templates.map((t) => (
            <li key={t.key}>
              <button
                type="button"
                aria-pressed={t.text === body}
                onClick={() => setBody(t.text)}
                className={cn(
                  'flex h-full w-full cursor-pointer flex-col justify-start rounded-[14px] p-3.5 text-left ring-1 transition-colors focus-visible:ring-4 focus-visible:ring-orange focus-visible:outline-none',
                  t.text === body
                    ? 'dash-tint ring-2 ring-[#2a7a4f]'
                    : 'ring-[var(--dash-edge)] hover:bg-[var(--dash-soft)]',
                )}
              >
                <span className="block text-[15.5px] font-bold text-ink">{t.name}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{t.when}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <TextField
              label="Your words"
              multiline
              rows={5}
              maxLength={480}
              value={body}
              onChange={setBody}
              hint="{school} and {district} change by themselves for each school."
            />
            <p
              className={cn('mt-2 text-[14.5px]', tooLong ? 'font-bold text-bad' : 'text-muted')}
              aria-live="polite"
            >
              {size.length} signs = {size.parts} SMS for each school.
              {tooLong && ' Too long: use fewer words.'}
              {!tooLong && size.parts > 1 && ' Shorter than 160 signs costs half or less.'}
              {size.special && ' An emoji or special sign makes it cost more: take it out.'}
            </p>
          </div>
          <div aria-label="How it looks" role="group" className="rounded-[22px] bg-[var(--dash-soft)] p-3.5">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-muted">
              <Smartphone className="size-4" aria-hidden /> On their phone
            </p>
            <p className="mt-2 rounded-[16px] rounded-tl-[4px] bg-white p-3 text-[15px] leading-snug break-words whitespace-pre-wrap text-[#1c2733] shadow-sm">
              {example}
            </p>
          </div>
        </div>
      </Panel>

      <Panel title="2. Who gets it">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SelectField
            label="Schools or institutions"
            value={who.kind}
            onChange={(v) =>
              set({ kind: v as SmsAudience['kind'], ...(v === 'INSTITUTION' && { levels: [] }) })
            }
            options={[
              { value: 'SCHOOL', label: 'Schools' },
              { value: 'INSTITUTION', label: 'Universities and colleges' },
              { value: 'ALL', label: 'All of them' },
            ]}
          />
          <SelectField
            label="District"
            value={who.districts[0] ?? ''}
            onChange={(v) => set({ districts: v ? [v] : [] })}
            placeholder="All districts"
            options={(lists.data?.districts ?? []).map((d) => ({ value: d.slug, label: d.name }))}
          />
          <SelectField
            label="Account"
            value={who.account}
            onChange={(v) => set({ account: v as SmsAudience['account'] })}
            options={[
              { value: 'ANY', label: 'With or without' },
              { value: 'NONE', label: 'No account yet' },
              { value: 'TEAM', label: 'Has an account' },
            ]}
          />
          <SelectField
            label="Plan"
            value={who.plan}
            onChange={(v) => set({ plan: v as SmsAudience['plan'] })}
            options={[
              { value: 'ANY', label: 'Any plan' },
              { value: 'FREE', label: 'Basic (free)' },
              { value: 'PAID', label: 'Paid plan' },
            ]}
          />
        </div>
        {who.kind === 'SCHOOL' && (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <CheckGroup
              legend="Levels (none ticked = all)"
              value={who.levels}
              onChange={(v) => set({ levels: v as SmsAudience['levels'] })}
              options={SCHOOL_LEVELS.map((l) => ({ value: l, label: label(l) }))}
            />
            <CheckGroup
              legend="Whose number"
              value={who.numbers}
              onChange={(v) => set({ numbers: v as SmsAudience['numbers'] })}
              options={[
                { value: 'MAIN', label: 'Head teacher' },
                { value: 'DIRECTOR', label: 'Director' },
                { value: 'BURSAR', label: 'Bursar' },
              ]}
            />
          </div>
        )}
      </Panel>

      <Panel title="3. The cost">
        {!who.numbers.length ? (
          <p className="text-muted">Tick whose number.</p>
        ) : !count ? (
          <p className="text-muted">Counting…</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            <Cost
              title="Who agreed: you can send now"
              people={count.agreed}
              sms={count.sms}
              cost={count.costUGX}
              strong
            />
            <Cost
              title="Everybody in this group"
              people={count.people}
              sms={count.allSms}
              cost={count.allCostUGX}
            />
          </div>
        )}
        <Calculator price={data.price.ugx} parts={size.parts} />
        <p className="mt-3 text-[14px] text-muted">
          One number gets it once, also when it stands on two schools. Sign-up codes use the same SMS money:
          keep some for them. {data.hours.from}:00 to {data.hours.to}:00 only, never at night.
        </p>
        <div className="mt-4 space-y-3">
          <FormAlert>{error}</FormAlert>
          <Toast>{ok}</Toast>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={pending || !data.smsOn || tooLong}
              onClick={() => void act('test', { body }, () => 'Sent to your phone. Read it there first.')}
            >
              <Smartphone className="size-4" aria-hidden /> Test on my phone
            </Button>
            {count && count.agreed > 0 && data.smsOn && !tooLong && (
              <ConfirmButton
                variant="navy"
                size="md"
                disabled={pending}
                confirmLabel={`Yes, send ${n(count.agreed)} for about ${ugx(count.costUGX)}`}
                onConfirm={() =>
                  act('send', { audience: who, body }, (r) => `On its way to ${n(r.people ?? 0)} numbers.`)
                }
              >
                <Send className="size-4" aria-hidden /> Send to {n(count.agreed)}
              </ConfirmButton>
            )}
          </div>
        </div>
      </Panel>

      <Agreed
        who={who}
        people={count?.people ?? 0}
        left={count ? count.people - count.agreed - count.stopped : 0}
        onDone={() => {
          setAgain((x) => x + 1);
          reload();
        }}
      />
    </>
  );
}

/** "What would 10,000 schools cost?", also before the list is uploaded. */
function Calculator({ price, parts }: { price: number; parts: number }) {
  const [many, setMany] = useState('10000');
  const schools = Math.min(1_000_000, Number(many.replace(/\D/g, '')) || 0);
  return (
    <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2 rounded-[16px] p-4 ring-1 ring-[var(--dash-edge)]">
      <TextField
        label="What would it cost for this many schools?"
        inputMode="numeric"
        value={many}
        onChange={(v) => setMany(v.replace(/\D/g, '').slice(0, 7))}
        className="w-full max-w-[300px]"
      />
      <p aria-live="polite" className="pb-2 text-[15px] text-muted tabular-nums">
        <strong className="text-[21px] font-extrabold text-ink">
          {ugx(schools * price * Math.max(1, parts))}
        </strong>{' '}
        for {n(schools * Math.max(1, parts))} SMS at {ugx(price)}
      </p>
    </div>
  );
}

function Cost({
  title,
  people,
  sms,
  cost,
  strong,
}: {
  title: string;
  people: number;
  sms: number;
  cost: number;
  strong?: boolean;
}) {
  return (
    <div
      className={cn('rounded-[16px] p-4', strong ? 'on-green bg-hero text-white' : 'bg-[var(--dash-soft)]')}
    >
      <p className={cn('text-[14.5px] font-semibold', strong ? 'text-white/90' : 'text-muted')}>{title}</p>
      <p
        className={cn(
          'mt-1 text-[28px] leading-tight font-extrabold tracking-tight tabular-nums',
          strong ? 'text-white' : 'text-ink',
        )}
      >
        {ugx(cost)}
      </p>
      <p className={cn('mt-0.5 text-[14.5px] tabular-nums', strong ? 'text-white/90' : 'text-muted')}>
        {n(people)} {people === 1 ? 'number' : 'numbers'}, {n(sms)} SMS
      </p>
    </div>
  );
}

/** The law: only people who agreed. Their yes is written down here, with how it was given. */
function Agreed({
  who,
  people,
  left,
  onDone,
}: {
  who: SmsAudience;
  people: number;
  left: number;
  onDone: () => void;
}) {
  const [how, setHow] = useState('');
  const [sure, setSure] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const { pending, error, run } = useSubmit();
  return (
    <Panel
      title="Who agreed"
      subtitle="In Uganda an SMS like this may go only to people who said yes before (messaging rules of 2019)."
    >
      <p className="text-[15px] text-ink">
        {left > 0 ? (
          <>
            <strong className="tabular-nums">{n(left)}</strong> {left === 1 ? 'number' : 'numbers'} in the
            group above did not agree yet. Did they say yes to you? Write it down for the whole group. For one
            school, choose its district and level first.
          </>
        ) : people > 0 ? (
          'Everybody in the group above has agreed or said stop.'
        ) : (
          'Nobody in the group above has a mobile number. Landlines get no SMS.'
        )}
      </p>
      {left > 0 && (
        <div className="mt-4 space-y-4">
          <SelectField
            label="How did they say yes?"
            className="max-w-sm"
            value={how}
            onChange={setHow}
            placeholder="Choose"
            options={SMS_AGREED_HOW.map((h) => ({ value: h, label: SMS_AGREED_LABEL[h] }))}
          />
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px] text-ink">
            <input
              type="checkbox"
              checked={sure}
              onChange={(e) => setSure(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-[#14532d]"
            />
            <span>
              It is true: these schools agreed to get news by SMS from SchoolsPortal UG. I can show how, when
              somebody asks.
            </span>
          </label>
          <FormAlert>{error}</FormAlert>
          <Button
            disabled={pending || !how || !sure}
            onClick={async () => {
              setOk(null);
              const r = await run(() =>
                api<{ added: number }>('/admin/marketing/agree', {
                  method: 'POST',
                  json: { audience: who, how, sure },
                }),
              );
              if (!r) return;
              setSure(false);
              setOk(`${n(r.added)} ${r.added === 1 ? 'number' : 'numbers'} added.`);
              onDone();
            }}
          >
            <Check className="size-4" aria-hidden /> They agreed
          </Button>
        </div>
      )}
      <div className="empty:hidden [&:not(:empty)]:mt-3">
        <Toast>{ok}</Toast>
      </div>
    </Panel>
  );
}

function Sent({ list, reload }: { list: Overview['campaigns']; reload: () => void }) {
  const { error, run } = useSubmit();
  const [gone, setGone] = useState<Overview['campaigns'][number] | null>(null);
  const change = async (id: string, to: string) => {
    await run(() => api(`/admin/marketing/${id}/${to}`, { method: 'POST' }));
    reload();
  };
  return (
    <Panel title="Sent messages">
      <FormAlert>{error}</FormAlert>
      {!list.length ? (
        <Empty icon={MessageSquareText}>Nothing sent yet.</Empty>
      ) : (
        <ul aria-label="Sent messages" className="space-y-2.5">
          {list.map((c) => {
            const total = c.sent + c.failed + c.waiting + c.stopped;
            const [tone, word] = STATUS[c.status];
            return (
              <li key={c.id} className="rounded-[14px] bg-[var(--dash-soft)] p-3.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <Badge tone={tone}>{word}</Badge>
                  <span className="text-[14px] text-muted">{date(c.createdAt)}</span>
                  <span className="ml-auto text-[15px] font-bold text-ink tabular-nums">
                    {n(c.sent)} of {n(total)} sent · {ugx(c.costUGX)}
                  </span>
                  {(c.status === 'DONE' || c.status === 'CANCELLED') && (
                    <DeleteButton name={`SMS of ${date(c.createdAt)}`} onClick={() => setGone(c)} />
                  )}
                </div>
                <p className="mt-2 text-[15px] leading-snug break-words text-ink">{c.body}</p>
                {(c.failed > 0 || c.stopped > 0) && (
                  <p className="mt-1.5 text-[14px] text-muted">
                    {[
                      c.failed > 0 && `${n(c.failed)} not delivered`,
                      c.stopped > 0 && `${n(c.stopped)} said stop`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                {c.note && <p className="mt-1.5 text-[14px] font-semibold text-bad">{c.note}</p>}
                {(c.status === 'SENDING' || c.status === 'PAUSED') && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {c.status === 'SENDING' ? (
                      <Button variant="outline" size="sm" onClick={() => void change(c.id, 'pause')}>
                        <Pause className="size-4" aria-hidden /> Pause
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => void change(c.id, 'resume')}>
                        <Play className="size-4" aria-hidden /> Go on
                      </Button>
                    )}
                    <ConfirmButton
                      variant="danger"
                      confirmLabel="Yes, stop it"
                      onConfirm={() => change(c.id, 'cancel')}
                    >
                      <X className="size-4" aria-hidden /> Stop for good
                    </ConfirmButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {gone && (
        <DeleteDialog
          path={`/admin/marketing/${gone.id}`}
          title="Delete this SMS?"
          name={`${gone.body.slice(0, 60)}${gone.body.length > 60 ? '…' : ''}`}
          note={date(gone.createdAt)}
          text="It leaves this list, with its numbers and cost. Who agreed and who said stop stays saved."
          onClose={() => setGone(null)}
          onDeleted={() => {
            setGone(null);
            reload();
          }}
        />
      )}
    </Panel>
  );
}

/** Somebody called and wants no more. */
function StopNumber({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState('');
  const [ok, setOk] = useState<string | null>(null);
  const { pending, error, fieldErrors, run } = useSubmit();
  return (
    <Panel title="Somebody wants no more SMS?" subtitle="Every SMS has a stop link. You can also do it here.">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setOk(null);
          if (!(await run(() => api('/admin/marketing/stop', { method: 'POST', json: { phone } })))) return;
          setPhone('');
          setOk('This number gets no more news.');
          onDone();
        }}
      >
        <TextField
          label="Phone number"
          type="tel"
          inputMode="tel"
          placeholder="0772 123 456"
          value={phone}
          onChange={setPhone}
          error={fieldErrors.phone}
          className="min-w-0 flex-1 basis-56 sm:max-w-xs"
        />
        <Button type="submit" variant="outline" disabled={pending || phone.trim().length < 9}>
          <Ban className="size-4" aria-hidden /> Stop this number
        </Button>
      </form>
      <div className="mt-3 empty:hidden">
        {!fieldErrors.phone && <FormAlert>{error}</FormAlert>}
        <Toast>{ok}</Toast>
      </div>
    </Panel>
  );
}
