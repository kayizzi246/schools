'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { planFor, type FieldKey } from '@edu/shared';
import { InPart, Loading } from '@/components/dashboard/ui';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SchoolAdmissions } from './admissions';
import { PortalBursaries } from './bursaries';
import { Campuses } from './campuses';
import { SchoolFees } from './fees';
import { NeedsListing } from './pages';
import { PortalPhotos } from './photos';
import { UpgradeCard } from './plan-lock';
import { ProfileForm, type QuickField } from './profile-form';
import { ProgrammesManager } from './programmes';
import { SchoolActivities, SchoolPersonnel, SchoolResults } from './school-sections';
import type { Kind } from './types';
import { useListing } from './use-listing';

/** The plan a step needs, and what to say when the school does not have it. */
export const LOCK: Partial<
  Record<
    FieldKey,
    { feature: 'subjects' | 'results' | 'chat' | 'video' | 'flier'; title: string; text: string }
  >
> = {
  subjects: { feature: 'subjects', title: 'Show your subjects', text: 'Parents see what you teach.' },
  results: {
    feature: 'results',
    title: 'Show your UNEB results',
    text: 'The two latest years for each exam.',
  },
  whatsapp: { feature: 'chat', title: 'WhatsApp chat button', text: 'One tap from your page.' },
  video: { feature: 'video', title: 'Show your school in a video', text: 'Parents watch it on your page.' },
  flier: { feature: 'flier', title: 'Share your flier', text: 'Parents download it from your page.' },
};
const WIDE: FieldKey[] = [
  'photos',
  'programmes',
  'fees',
  'admissions',
  'facilities',
  'subjects',
  'results',
  'activities',
  'staff',
  'offers',
  'campuses',
  'video',
];

/**
 * A step of "Put your school online", filled in on the spot (owner, 2027-01-02). These are the forms of the pages
 * themselves, so the same rules hold; a saved answer closes the pop-up, pictures and lists stay open for the next one.
 */
export function StepDialog({
  kind,
  field,
  title,
  locked,
  onClose,
}: {
  kind: Kind;
  field: FieldKey;
  title: string;
  /** Not in the plan: the pop-up sells it. */
  locked: boolean;
  onClose: () => void;
}) {
  const lock = locked ? LOCK[field] : undefined;
  /** Saves as you go: closed with "Done". */
  const open = stays(kind, field);
  const wide = WIDE.includes(field);
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0a0a0a]/45 backdrop-blur-[3px]" />
        <Dialog.Content
          aria-describedby={undefined}
          // Only the X and Esc close it: a tap beside it must not throw away what was typed.
          onInteractOutside={(e) => e.preventDefault()}
          className={cn(
            'dash-main fixed top-1/2 left-1/2 z-50 flex max-h-[92dvh] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[22px] bg-white text-ink outline-none',
            wide ? 'w-[min(920px,calc(100vw-20px))]' : 'w-[min(480px,calc(100vw-20px))]',
          )}
        >
          <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
            <Dialog.Title className="text-[21px] leading-tight font-extrabold tracking-tight">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="-mr-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-page"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          {/* `dash-shell`: the looks of the dashboard (buttons, tables as cards on phones); it is outside the frame here. */}
          <div className="dash-shell min-h-0 flex-1 overflow-y-auto !bg-white overscroll-contain px-4 pt-3 pb-5 sm:px-6 sm:pb-6">
            <InPart.Provider value="popup">
              {lock ? (
                <UpgradeCard to={planFor(lock.feature)} title={lock.title}>
                  {lock.text}
                </UpgradeCard>
              ) : (
                (open ?? <Saved kind={kind} field={field} onSaved={onClose} />)
              )}
            </InPart.Provider>
            {open && !lock && (
              <Button variant="navy" className="mt-4 w-full" onClick={onClose}>
                Done
              </Button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The steps that save by themselves: pictures, and lists with their own "Add". */
function stays(kind: Kind, field: FieldKey) {
  switch (field) {
    case 'logo':
    case 'photos':
    case 'video':
    case 'flier':
      return <PortalPhotos kind={kind} only={field} />;
    case 'programmes':
      return <ProgrammesManager />;
    case 'campuses':
      return <Campuses />;
    case 'offers':
      return <PortalBursaries kind={kind} />;
    default:
      return null;
  }
}

/** The steps with a "Save" button, which closes the pop-up. */
function Saved({ kind, field, onSaved }: { kind: Kind; field: FieldKey; onSaved: () => void }) {
  switch (field) {
    case 'fees':
      return <SchoolFees onSaved={onSaved} />;
    case 'admissions':
      return <SchoolAdmissions onSaved={onSaved} />;
    case 'activities':
      return <SchoolActivities onSaved={onSaved} />;
    case 'staff':
      return <SchoolPersonnel onSaved={onSaved} />;
    case 'results':
      return <SchoolResults onSaved={onSaved} />;
    default:
      return <OneAnswer kind={kind} field={field as QuickField} onSaved={onSaved} />;
  }
}

function OneAnswer({ kind, field, onSaved }: { kind: Kind; field: QuickField; onSaved: () => void }) {
  const { data, error, loading, reload } = useListing(kind);
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind={kind} error={error} retry={reload} />;
  return <ProfileForm kind={kind} mode="edit" initial={data.profile} only={field} onSaved={onSaved} />;
}
