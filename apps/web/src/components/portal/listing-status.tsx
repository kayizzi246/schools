'use client';

import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Clock, FileEdit } from 'lucide-react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { people, type Kind } from './types';

/** Banner telling the owner where their listing stands and what to do next. */
export function ListingStatus({
  kind,
  status,
  slug,
  reason,
  pendingChanges,
  onChange,
  quietWhenLive,
  hideDraft,
}: {
  kind: Kind;
  status: string;
  slug: string;
  reason: string | null;
  pendingChanges: boolean;
  onChange: () => void;
  /** Leave out the green "Verified and live" banner (the home page shows it in its own header). */
  quietWhenLive?: boolean;
  /** Leave out the draft / rejected banners (the home page's "Put your … online" card covers them). */
  hideDraft?: boolean;
}) {
  const { pending, error, run } = useSubmit();
  const submit = async () => {
    const ok = await run(() => api(`/manage/${kind}/submit`, { method: 'POST' }));
    if (ok) onChange();
  };
  const publicHref = `/${kind === 'school' ? 'schools' : 'institutions'}/${slug}`;
  const box = 'flex flex-wrap items-start gap-3 rounded-[12px] border p-3';
  return (
    <div className="space-y-2">
      {status === 'DRAFT' && !hideDraft && (
        <div className={`${box} border-line bg-white`}>
          <FileEdit className="mt-0.5 size-5 text-navy" aria-hidden />
          <div className="flex-1">
            <p className="font-semibold">Draft: not visible to {people(kind).many} yet</p>
            <p className="text-sm text-muted">
              Complete your profile, add photos{kind === 'school' ? ' and fees' : ' and programmes'}, then
              submit for verification.
            </p>
          </div>
          <Button onClick={() => void submit()} disabled={pending}>
            {pending ? 'Submitting…' : 'Submit for review'}
          </Button>
        </div>
      )}
      {status === 'PENDING' && (
        <div className={`${box} border-warn/30 bg-warn-bg text-warn`}>
          <Clock className="mt-0.5 size-5" aria-hidden />
          <p>
            <strong>Waiting for verification.</strong> Our team usually checks new listings within 2 working
            days. You can keep editing meanwhile.
          </p>
        </div>
      )}
      {status === 'REJECTED' && !hideDraft && (
        <div className={`${box} border-bad/30 bg-bad-bg text-bad`}>
          <AlertTriangle className="mt-0.5 size-5" aria-hidden />
          <div className="flex-1">
            <p className="font-semibold">Not approved yet</p>
            <p className="text-sm">{reason}</p>
          </div>
          <Button onClick={() => void submit()} disabled={pending}>
            {pending ? 'Submitting…' : 'I fixed it, submit again'}
          </Button>
        </div>
      )}
      {status === 'SUSPENDED' && (
        <div className={`${box} border-bad/30 bg-bad-bg text-bad`}>
          <AlertTriangle className="mt-0.5 size-5" aria-hidden />
          <p>This listing is suspended and hidden from search. Please contact support.</p>
        </div>
      )}
      {status === 'VERIFIED' && !quietWhenLive && (
        <div className={`${box} border-ok/30 bg-ok-bg text-ok`}>
          <CheckCircle2 className="mt-0.5 size-5" aria-hidden />
          <p className="flex-1">
            <strong>Verified and live.</strong>{' '}
            <Link href={publicHref} className="font-semibold underline">
              View your public page
            </Link>
          </p>
        </div>
      )}
      {pendingChanges && status === 'VERIFIED' && (
        <div className={`${box} border-info/30 bg-info-bg text-info`}>
          <Clock className="mt-0.5 size-5" aria-hidden />
          <p>
            Some changes (fees, programmes or documents) are waiting for review. {people(kind).Many} still see
            the current version until they are approved.
          </p>
        </div>
      )}
      <FormAlert>{error}</FormAlert>
    </div>
  );
}
