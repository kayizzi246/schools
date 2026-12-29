'use client';

import Link from 'next/link';
import { useContext } from 'react';
import { ChevronRight, Images, School, Wallet } from 'lucide-react';
import { formatUGX } from '@edu/shared';
import { InPart, Loading, LoadError, PageHeader } from '@/components/dashboard/ui';
import { ManageMine } from '@/components/access/manage-mine';
import { ProfileForm } from './profile-form';
import { base, type Kind, type SchoolData } from './types';
import { useListing } from './use-listing';

/** Shown when a page needs the listing but the account has not created one yet. */
export function NeedsListing({
  kind,
  error,
  retry,
}: {
  kind: Kind;
  error: Parameters<typeof LoadError>[0]['error'];
  retry: () => void;
}) {
  if (error?.status === 404)
    return (
      <>
        <ManageMine className="mb-4" />
        <p className="rounded-[12px] border border-line bg-white p-5">
          First,{' '}
          <Link href={base(kind)} className="font-semibold text-navy underline">
            create your {kind} listing
          </Link>
          .
        </p>
      </>
    );
  return <LoadError error={error} retry={retry} />;
}

export function PortalProfile({ kind }: { kind: Kind }) {
  const { data, error, loading, reload } = useListing(kind);
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind={kind} error={error} retry={reload} />;
  return (
    <>
      <PageHeader title="Profile" intro="Changes go live at once." />
      <ProfileForm
        key={data.id}
        kind={kind}
        mode="edit"
        head={data.kind === 'school' ? <SchoolHead s={data} /> : undefined}
        initial={data.profile}
        onSaved={reload}
        plan={data.kind === 'school' ? data.editPlan : undefined}
      />
    </>
  );
}

/** Logo, school number and the way to the pictures and fees, which have pages of their own. */
function SchoolHead({ s }: { s: SchoolData }) {
  const inPart = useContext(InPart);
  const amounts = s.fees.map((f) => Number(f.tuitionUGX));
  const [from, to] = [Math.min(...amounts), Math.max(...amounts)];
  const links = [
    { href: 'photos', text: 'Logo, photos & video', sub: `${s.photos.length} photos`, icon: Images },
    {
      href: 'fees',
      text: 'School fees',
      sub: !amounts.length
        ? 'Not added yet'
        : to > from
          ? `${formatUGX(from)} to ${formatUGX(to)}`
          : formatUGX(from),
      icon: Wallet,
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="step-tile flex items-center gap-3 rounded-[14px] p-3">
        <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-[12px] bg-white">
          {s.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- small logo from storage
            <img src={s.logoUrl} alt="" className="size-full object-contain p-1" />
          ) : (
            <School className="size-6 text-[#5b6774]" aria-hidden />
          )}
        </span>
        <span>
          <span className="block text-[13.5px] text-muted">School ID</span>
          <span className="block text-[20px] font-extrabold tabular-nums">{s.schoolNo}</span>
        </span>
      </div>
      {links.map((l) => (
        <Link
          key={l.href}
          href={inPart ? `#part-${l.href}` : `${base('school')}/${l.href}`}
          className="step-tile group flex items-center gap-3 rounded-[14px] p-3"
        >
          <l.icon className="size-6 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{l.text}</span>
            <span className="block text-[13.5px] text-muted">{l.sub}</span>
          </span>
          <ChevronRight
            className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      ))}
    </div>
  );
}
