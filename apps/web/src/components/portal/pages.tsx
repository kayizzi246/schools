'use client';

import Link from 'next/link';
import { Loading, LoadError, PageHeader } from '@/components/dashboard/ui';
import { ProfileForm } from './profile-form';
import { base, type Kind } from './types';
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
      <p className="rounded-[12px] border border-line bg-white p-6">
        First,{' '}
        <Link href={base(kind)} className="font-semibold text-navy underline">
          create your {kind} listing
        </Link>
        .
      </p>
    );
  return <LoadError error={error} retry={retry} />;
}

export function PortalProfile({ kind }: { kind: Kind }) {
  const { data, error, loading, reload } = useListing(kind);
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind={kind} error={error} retry={reload} />;
  return (
    <>
      <PageHeader
        title="Profile"
        intro="These details appear on your public page and in search. Changes here go live at once."
      />
      <ProfileForm
        key={data.id}
        kind={kind}
        mode="edit"
        initial={data.profile}
        onSaved={reload}
        plan={data.kind === 'school' ? data.planCode : undefined}
      />
    </>
  );
}
