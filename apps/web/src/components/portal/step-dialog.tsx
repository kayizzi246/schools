'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { InPart, Loading } from '@/components/dashboard/ui';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { SchoolAdmissions } from './admissions';
import { SchoolFees } from './fees';
import { NeedsListing } from './pages';
import { PortalPhotos } from './photos';
import { ProfileForm, type QuickField } from './profile-form';
import { ProgrammesManager } from './programmes';
import type { Kind } from './types';
import { useListing } from './use-listing';

/** One answer of the details form, read from the words of the step (`profileStrength` in @edu/shared). */
const FIELD: [RegExp, QuickField][] = [
  [/description/i, 'description'],
  [/phone/i, 'phone'],
  [/email/i, 'email'],
  [/website/i, 'website'],
  [/location|map/i, 'lat'],
  [/address/i, 'address'],
  [/faith/i, 'religion'],
  [/ownership/i, 'ownership'],
  [/year|founded/i, 'foundedYear'],
];

/**
 * A step of "Put your school online", filled in on the spot (owner, 2027-01-02). These are the forms of the pages
 * themselves, so the same rules hold; a saved answer closes the pop-up, pictures stay open for the next one.
 */
export function StepDialog({
  kind,
  tip,
  title,
  onClose,
}: {
  kind: Kind;
  tip: string;
  title: string;
  onClose: () => void;
}) {
  const pictures = /logo/i.test(tip) ? 'logo' : /photo|cover/i.test(tip) ? 'photos' : null;
  const programmes = /programme/i.test(tip);
  const field = FIELD.find(([words]) => words.test(tip))?.[1];
  const wide = pictures === 'photos' || programmes || /fees|admission/i.test(tip);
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
              {pictures ? (
                <PortalPhotos kind={kind} only={pictures} />
              ) : programmes ? (
                <ProgrammesManager />
              ) : /fees/i.test(tip) ? (
                <SchoolFees onSaved={onClose} />
              ) : /admission/i.test(tip) ? (
                <SchoolAdmissions onSaved={onClose} />
              ) : field ? (
                <OneAnswer kind={kind} field={field} onSaved={onClose} />
              ) : null}
            </InPart.Provider>
            {(pictures || programmes) && (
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

function OneAnswer({ kind, field, onSaved }: { kind: Kind; field: QuickField; onSaved: () => void }) {
  const { data, error, loading, reload } = useListing(kind);
  if (loading && !data) return <Loading />;
  if (error || !data) return <NeedsListing kind={kind} error={error} retry={reload} />;
  return <ProfileForm kind={kind} mode="edit" initial={data.profile} only={field} onSaved={onSaved} />;
}
