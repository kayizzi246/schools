'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { PROVIDER_TYPES, label, providerProfileSchema } from '@edu/shared';
import { SelectField, TextField } from '@/components/dashboard/fields';
import {
  BarChart,
  Empty,
  Kpi,
  KpiGrid,
  Loading,
  LoadError,
  PageHeader,
  Panel,
  TableBox,
  Td,
  Th,
  Toast,
} from '@/components/dashboard/ui';
import { DeleteButton, DeleteDialog } from '@/components/admin/delete-listing';
import { FormAlert, useSubmit } from '@/components/forms';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { api } from '@/lib/api';
import { EMPTY, date, ugx } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { STATUS_LABEL, type MyMaterial, type ProviderOverview, type ProviderProfile } from './types';

const short = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Loads the provider overview; accounts without a provider profile are sent to set one up first. */
function useProvider() {
  return useApi<ProviderOverview>('/provider/overview');
}

function NeedsProfile({
  error,
  retry,
}: {
  error: Parameters<typeof LoadError>[0]['error'];
  retry: () => void;
}) {
  if (error?.status === 403)
    return (
      <>
        <PageHeader
          title="Sell learning materials"
          intro="Upload notes, past papers, revision guides and more. Free or paid, you earn on every sale."
        />
        <ProviderProfileForm onSaved={retry} />
      </>
    );
  return <LoadError error={error} retry={retry} />;
}

export function ProviderOverviewPage() {
  const { data, error, loading, reload } = useProvider();
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsProfile error={error} retry={reload} />;
  const { kpis } = data;
  const top = [...data.materials]
    .filter((m) => m.status === 'PUBLISHED')
    .sort((a, b) => b.salesCount - a.salesCount)
    .slice(0, 5);
  return (
    <>
      <PageHeader
        title="E-learning"
        intro="Uploads go live at once."
        actions={
          <Link href="/dashboard/provider/materials/new" className={buttonVariants()}>
            <Plus className="size-4" aria-hidden /> Upload material
          </Link>
        }
      />
      <div className="space-y-4">
        <KpiGrid>
          <Kpi label="Money in this month" value={ugx(kpis.netThisMonthUGX)} hint="After the payment fee" />
          <Kpi label="Sales this month" value={kpis.salesThisMonth} />
          <Kpi label="Live materials" value={kpis.published} href="/dashboard/provider/materials" />
          <Kpi label="Average rating" value={kpis.rating ? kpis.rating.toFixed(1) : EMPTY} />
        </KpiGrid>
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <Panel title="Money in, last 8 weeks">
            <BarChart
              label="Money in per week"
              data={data.weeks.map((w) => ({ label: short(w.week), value: w.net }))}
              format={(n) => ugx(n)}
            />
          </Panel>
          <Panel title="Best sellers">
            {top.length === 0 ? (
              <Empty>No sales yet.</Empty>
            ) : (
              <ol className="space-y-2">
                {top.map((m) => (
                  <li
                    key={m.id}
                    className="flex justify-between gap-3 border-b border-line pb-2 last:border-0"
                  >
                    <Link
                      href={`/dashboard/provider/materials/${m.id}`}
                      className="font-semibold text-navy hover:underline"
                    >
                      {m.title}
                    </Link>
                    <span className="shrink-0 text-sm">{m.salesCount} sold</span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
        <MaterialsTable
          materials={data.materials.slice(0, 8)}
          title="Recently updated"
          onDeleted={() => void reload()}
        />
      </div>
    </>
  );
}

function MaterialsTable({
  materials,
  title,
  onDeleted,
}: {
  materials: MyMaterial[];
  title: string;
  onDeleted: () => void;
}) {
  const [gone, setGone] = useState<MyMaterial | null>(null);
  return (
    <Panel title={title}>
      {materials.length === 0 ? (
        <Empty>
          Nothing uploaded yet.{' '}
          <Link href="/dashboard/provider/materials/new" className="font-semibold text-navy underline">
            Upload your first material
          </Link>
        </Empty>
      ) : (
        <TableBox minWidth={680}>
          <thead>
            <tr>
              <Th>Title</Th>
              <Th>Level · subject</Th>
              <Th>Price</Th>
              <Th>Sales</Th>
              <Th>Status</Th>
              <Th>
                <span className="sr-only">Delete</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {materials.map((m) => (
              <tr key={m.id}>
                <Td>
                  <Link
                    href={`/dashboard/provider/materials/${m.id}`}
                    className="font-semibold text-navy hover:underline"
                  >
                    {m.title}
                  </Link>
                  <p className="text-xs text-muted">{label(m.type)}</p>
                </Td>
                <Td>
                  {label(m.level)} · {m.subject}
                </Td>
                <Td className="whitespace-nowrap">{m.priceUGX ? ugx(m.priceUGX) : 'Free'}</Td>
                <Td>{m.priceUGX ? m.salesCount : m.downloadCount}</Td>
                <Td>
                  <Badge status={m.status}>{STATUS_LABEL[m.status]}</Badge>
                  {m.hasPendingEdit && (
                    <Badge tone="blue" className="mt-1">
                      Edit in review
                    </Badge>
                  )}
                </Td>
                <Td>
                  <DeleteButton name={m.title} onClick={() => setGone(m)} />
                </Td>
              </tr>
            ))}
          </tbody>
        </TableBox>
      )}
      {gone && (
        <DeleteDialog
          path={`/provider/materials/${gone.id}`}
          title="Delete this material?"
          name={gone.title}
          note={label(gone.type)}
          text="It is no longer for sale. People who bought it keep it."
          onClose={() => setGone(null)}
          onDeleted={() => {
            setGone(null);
            onDeleted();
          }}
        />
      )}
    </Panel>
  );
}

export function ProviderMaterialsPage() {
  const { data, error, loading, reload } = useProvider();
  const [status, setStatus] = useState('');
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsProfile error={error} retry={reload} />;
  const list = data.materials.filter((m) => !status || m.status === status);
  return (
    <>
      <PageHeader
        title="My materials"
        actions={
          <Link href="/dashboard/provider/materials/new" className={buttonVariants()}>
            <Plus className="size-4" aria-hidden /> Upload material
          </Link>
        }
      />
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {['', 'DRAFT', 'IN_REVIEW', 'PUBLISHED', 'REJECTED'].map((s) => (
          <Button
            key={s || 'all'}
            size="sm"
            variant={status === s ? 'navy' : 'outline'}
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
          >
            {s ? STATUS_LABEL[s as MyMaterial['status']] : 'All'} (
            {s ? data.materials.filter((m) => m.status === s).length : data.materials.length})
          </Button>
        ))}
      </div>
      <MaterialsTable materials={list} title={`${list.length} materials`} onDeleted={() => void reload()} />
    </>
  );
}

export function ProviderEarningsPage() {
  const { data, error, loading, reload } = useProvider();
  const [amount, setAmount] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const { pending, error: saveError, fieldErrors, run, setError } = useSubmit();
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsProfile error={error} retry={reload} />;
  const open = data.payouts.some((p) => p.status === 'REQUESTED' || p.status === 'APPROVED');
  const hasMethod = Boolean(data.profile.payoutMethod && data.profile.payoutNumber);

  const request = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount.replace(/[,\s]/g, ''));
    if (!Number.isInteger(n) || n < data.minPayoutUGX)
      return setError(`Enter at least ${ugx(data.minPayoutUGX)}.`);
    if (n > data.kpis.balanceUGX) return setError('That is more than your available balance.');
    const ok = await run(() => api('/provider/payouts', { method: 'POST', json: { amountUGX: n } }));
    if (ok) {
      setDone(`Payout of ${ugx(n)} requested. We pay within 3 working days after approval.`);
      setAmount('');
      await reload();
    }
  };

  return (
    <>
      <PageHeader title="Earnings & payouts" intro="Your share after commission and fees." />
      <div className="space-y-4">
        <KpiGrid>
          <Kpi label="Available balance" value={ugx(data.kpis.balanceUGX)} />
          <Kpi
            label="Earned this month"
            value={ugx(data.kpis.netThisMonthUGX)}
            hint={`from ${ugx(data.kpis.grossThisMonthUGX)} in sales`}
          />
          <Kpi label="Sales this month" value={data.kpis.salesThisMonth} />
          <Kpi label="Minimum payout" value={ugx(data.minPayoutUGX)} />
        </KpiGrid>
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <Panel title="Payouts">
            {data.payouts.length === 0 ? (
              <Empty>No payouts yet.</Empty>
            ) : (
              <TableBox minWidth={560}>
                <thead>
                  <tr>
                    <Th>Requested</Th>
                    <Th>Amount</Th>
                    <Th>To</Th>
                    <Th>Status</Th>
                    <Th>Reference</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.payouts.map((p) => (
                    <tr key={p.id}>
                      <Td>{date(p.requestedAt)}</Td>
                      <Td className="whitespace-nowrap">{ugx(p.amountUGX)}</Td>
                      <Td>
                        {label(p.method)} {p.number}
                      </Td>
                      <Td>
                        <Badge status={p.status}>{label(p.status)}</Badge>
                        {p.reason && <p className="mt-1 text-xs text-muted">{p.reason}</p>}
                      </Td>
                      <Td className="text-xs tabular-nums">{p.reference ?? EMPTY}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableBox>
            )}
          </Panel>
          <Panel title="Request a payout">
            {!hasMethod ? (
              <p className="text-sm">
                Add your Mobile Money or bank details in your{' '}
                <Link href="/dashboard/provider/profile" className="font-semibold text-navy underline">
                  provider profile
                </Link>{' '}
                first.
              </p>
            ) : open ? (
              <p className="text-sm text-muted">
                You have a payout in progress. You can request another once it is paid.
              </p>
            ) : data.kpis.balanceUGX < data.minPayoutUGX ? (
              <p className="text-sm text-muted">
                You can request a payout once your balance reaches {ugx(data.minPayoutUGX)}.
              </p>
            ) : (
              <form onSubmit={request} className="space-y-3" noValidate>
                <FormAlert>{saveError}</FormAlert>
                <TextField
                  label="Amount (UGX)"
                  inputMode="numeric"
                  value={amount}
                  onChange={setAmount}
                  error={fieldErrors.amountUGX}
                  hint={`Up to ${ugx(data.kpis.balanceUGX)}`}
                />
                <p className="text-sm text-muted">
                  Paid to {label(data.profile.payoutMethod ?? '')} {data.profile.payoutNumber}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={pending}>
                    {pending ? 'Requesting…' : 'Request payout'}
                  </Button>
                  <Button variant="outline" onClick={() => setAmount(String(data.kpis.balanceUGX))}>
                    Withdraw all
                  </Button>
                </div>
              </form>
            )}
            <div className="mt-3">
              <Toast>{done}</Toast>
            </div>
          </Panel>
        </div>
        <Panel title="Sales">
          {data.earnings.length === 0 ? (
            <Empty>No sales yet.</Empty>
          ) : (
            <TableBox minWidth={640}>
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>Material</Th>
                  <Th>Price</Th>
                  <Th>Commission</Th>
                  <Th>Payment fee</Th>
                  <Th>You earn</Th>
                </tr>
              </thead>
              <tbody>
                {data.earnings.map((e) => (
                  <tr key={e.id}>
                    <Td>{date(e.createdAt)}</Td>
                    <Td>{e.title}</Td>
                    <Td>{ugx(e.grossUGX)}</Td>
                    <Td>−{ugx(e.commissionUGX)}</Td>
                    <Td>−{ugx(e.feeUGX)}</Td>
                    <Td className="font-semibold">{ugx(e.netUGX)}</Td>
                  </tr>
                ))}
              </tbody>
            </TableBox>
          )}
        </Panel>
      </div>
    </>
  );
}

export function ProviderProfilePage() {
  const { data, error, loading, reload } = useApi<{ profile: ProviderProfile | null }>('/provider/me');
  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={reload} />;
  return (
    <>
      <PageHeader title="Provider profile" intro="Payout details stay private." />
      <ProviderProfileForm key={data.profile?.id ?? 'new'} initial={data.profile} onSaved={reload} />
    </>
  );
}

function ProviderProfileForm({
  initial,
  onSaved,
}: {
  initial?: ProviderProfile | null;
  onSaved: () => void;
}) {
  const [f, setF] = useState({
    displayName: initial?.displayName ?? '',
    type: initial?.type ?? 'TEACHER',
    bio: initial?.bio ?? '',
    payoutMethod: initial?.payoutMethod ?? '',
    payoutAccountName: initial?.payoutAccountName ?? '',
    payoutNumber: initial?.payoutNumber ?? '',
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, fieldErrors, run, setError } = useSubmit();
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const e = { ...fieldErrors, ...errs };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setDone(null);
    const check = providerProfileSchema.safeParse({ ...f, payoutMethod: f.payoutMethod || null });
    if (!check.success) {
      setErrs(Object.fromEntries(check.error.issues.map((i) => [i.path.join('.'), i.message])));
      return setError('Please check the highlighted fields.');
    }
    setErrs({});
    const ok = await run(() => api('/provider/profile', { method: 'PUT', json: check.data }));
    if (ok) {
      setDone('Saved.');
      onSaved();
    }
  };

  return (
    <Panel>
      <form onSubmit={save} className="grid gap-3 md:grid-cols-2" noValidate>
        <div className="md:col-span-2">
          <FormAlert>{error}</FormAlert>
        </div>
        <TextField
          label="Name shown to learners"
          value={f.displayName}
          onChange={set('displayName')}
          error={e.displayName}
          placeholder="e.g. Mr. Okello Maths Notes"
        />
        <SelectField
          label="I am a"
          value={f.type}
          onChange={set('type')}
          options={PROVIDER_TYPES.map((t) => ({ value: t, label: label(t) }))}
          error={e.type}
        />
        <TextField
          label="About you (optional)"
          multiline
          rows={3}
          value={f.bio}
          onChange={set('bio')}
          error={e.bio}
          className="md:col-span-2"
        />
        <h2 className="pt-2 text-xl font-bold md:col-span-2">Payout details</h2>
        <SelectField
          label="Pay me by"
          value={f.payoutMethod}
          onChange={set('payoutMethod')}
          placeholder="Choose…"
          options={[
            { value: 'MTN_MOMO', label: 'MTN Mobile Money' },
            { value: 'AIRTEL_MONEY', label: 'Airtel Money' },
            { value: 'BANK', label: 'Bank transfer' },
          ]}
          error={e.payoutMethod}
        />
        <TextField
          label={f.payoutMethod === 'BANK' ? 'Bank, branch and account number' : 'Mobile Money number'}
          value={f.payoutNumber}
          onChange={set('payoutNumber')}
          error={e.payoutNumber}
        />
        <TextField
          label="Account name"
          value={f.payoutAccountName}
          onChange={set('payoutAccountName')}
          error={e.payoutAccountName}
          hint="As registered with the network or bank"
        />
        <div className="flex items-center gap-3 md:col-span-2">
          <Button type="submit" disabled={pending}>
            {pending ? 'Saving…' : initial ? 'Save profile' : 'Start selling'}
          </Button>
          <Toast>{done}</Toast>
        </div>
      </form>
    </Panel>
  );
}
