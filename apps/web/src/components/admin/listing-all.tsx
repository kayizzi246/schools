'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { SectionJump } from '@/components/dashboard/section-jump';
import { InPart, PageHeader } from '@/components/dashboard/ui';
import { FormAlert } from '@/components/forms';
import { SchoolAdmissions } from '@/components/portal/admissions';
import { PortalBursaries } from '@/components/portal/bursaries';
import { Campuses } from '@/components/portal/campuses';
import { SchoolFees } from '@/components/portal/fees';
import { PortalProfile } from '@/components/portal/pages';
import { PortalPhotos } from '@/components/portal/photos';
import { ProgrammesManager } from '@/components/portal/programmes';
import { SchoolActivities, SchoolPersonnel, SchoolResults } from '@/components/portal/school-sections';
import { buttonVariants } from '@/components/ui/button';
import { ADMIN_BASE } from '@/lib/acting';
import { INFO_PARTS, type InfoKey, type ListingKind } from './school-sections-list';

const PART: Record<InfoKey, (p: { kind: ListingKind }) => React.ReactNode> = {
  profile: ({ kind }) => <PortalProfile kind={kind} />,
  photos: ({ kind }) => <PortalPhotos kind={kind} />,
  fees: () => <SchoolFees />,
  admissions: () => <SchoolAdmissions />,
  results: () => <SchoolResults />,
  activities: () => <SchoolActivities />,
  personnel: () => <SchoolPersonnel />,
  bursaries: ({ kind }) => <PortalBursaries kind={kind} />,
  programmes: () => <ProgrammesManager />,
  campuses: () => <Campuses />,
};

/**
 * All the information of a school or institution on one page (owner, 2026-12-29). The parts are the team's own pages,
 * each with its own Save, so a mistake in one never holds up the others. `focus` (from the address) is scrolled to.
 */
export function ListingAll({ kind, focus }: { kind: ListingKind; focus: InfoKey }) {
  const box = useRef<HTMLDivElement>(null);
  const isNew = useSearchParams().has('new');

  // The parts above load at their own pace and push this one down: stay on it until they are in, or the person moves.
  useEffect(() => {
    if (focus === 'profile' || !box.current) return;
    const go = () => document.getElementById(`part-${focus}`)?.scrollIntoView();
    const sizes = new ResizeObserver(go);
    sizes.observe(box.current);
    const stop = () => {
      sizes.disconnect();
      clearTimeout(end);
      for (const e of EVENTS) window.removeEventListener(e, stop);
    };
    const EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    for (const e of EVENTS) window.addEventListener(e, stop, { passive: true });
    const end = setTimeout(stop, 5000);
    return stop;
  }, [focus]);

  return (
    <>
      <PageHeader
        title={kind === 'school' ? 'School information' : 'All information'}
        intro="Everything is on this page. Save each part."
        actions={
          isNew ? (
            <Link href={`${ADMIN_BASE[kind]}/new`} className={buttonVariants({ variant: 'outline' })}>
              <Plus className="size-4" aria-hidden /> Add another
            </Link>
          ) : undefined
        }
      />
      <SectionJump of="part" watch={kind} />
      <div ref={box} className="mt-4 space-y-10 [&_.save-bar]:z-10 [&_form_.section-jump]:hidden">
        <InPart.Provider value>
          {INFO_PARTS[kind].map(({ key, label }) => {
            const Body = PART[key];
            return (
              <section
                key={key}
                id={`part-${key}`}
                data-part={label}
                aria-label={label}
                className="scroll-mt-32 lg:scroll-mt-16"
              >
                {isNew && key === 'photos' && (
                  <div className="mb-4">
                    <FormAlert tone="success">Saved and live. Now add the photos and the rest.</FormAlert>
                  </div>
                )}
                <Body kind={kind} />
              </section>
            );
          })}
        </InPart.Provider>
      </div>
    </>
  );
}
