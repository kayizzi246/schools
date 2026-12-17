'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { CheckCircle2, Lock, MapPin } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import type { Teaser } from '@/lib/server-api';
import { useAccess } from './access-provider';

const WHAT: Record<Teaser['kind'], string> = {
  school: 'fees per class, contacts and WhatsApp, UNEB results, admissions, facilities and parent reviews',
  institution: 'programmes and fees, contacts, campuses, admissions and student reviews',
  programme: 'tuition per semester, entry requirements, intakes and contacts',
  compare: 'fees, results and facilities side by side',
};

/**
 * Shown in place of a profile when the visitor has no pass. Opens the pass pop-up at once; after paying, the page
 * reloads with the full profile. (The API gives the data only with a pass, so nothing is hidden in this page.)
 */
export function LockedProfile({ teaser, back = '/search' }: { teaser: Teaser; back?: string }) {
  const router = useRouter();
  const { ready, unlocked, requirePass } = useAccess();
  const asked = useRef(false);
  const unlock = () => requirePass(() => router.refresh());

  useEffect(() => {
    if (!ready || asked.current) return;
    asked.current = true;
    // Logged in with a pass already (e.g. the server saw an expired session cookie): just reload.
    if (unlocked) router.refresh();
    else unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the pass status is known
  }, [ready, unlocked]);

  return (
    <div className="container-page max-w-2xl py-6">
      <div className="overflow-hidden rounded-[22px] border border-line bg-white">
        <div className="on-green flex items-center gap-4 bg-hero p-5 text-white">
          {teaser.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- small remote logo, no layout shift
            <img
              src={teaser.imageUrl}
              alt=""
              className="size-16 shrink-0 rounded-[14px] bg-white object-cover"
            />
          ) : (
            <span className="grid size-16 shrink-0 place-items-center rounded-[14px] bg-white/10">
              <Lock className="size-7" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <h1 className="text-[23.5px] leading-tight font-[800] text-white">{teaser.name}</h1>
            {teaser.district && (
              <p className="mt-1 flex items-center gap-1 text-[15.5px] text-white/85">
                <MapPin className="size-4" aria-hidden /> {teaser.district}
              </p>
            )}
          </div>
        </div>
        <div className="space-y-4 p-5">
          <p className="flex items-start gap-2 text-[16.5px]">
            <Lock className="mt-0.5 size-5 shrink-0 text-orange-text" aria-hidden />
            <span>Get a pass to see {WHAT[teaser.kind]}. One pass opens every profile until it ends.</span>
          </p>
          <ul className="grid gap-1.5 text-[15.5px] text-muted">
            {[
              'Day, week or month pass',
              'Pay with MTN / Airtel Mobile Money or card',
              'Search stays free',
            ].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-ok" aria-hidden /> {t}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" onClick={unlock}>
              <Lock className="size-4" aria-hidden /> Unlock with a pass
            </Button>
            <Link href={back} className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              Back to search
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
