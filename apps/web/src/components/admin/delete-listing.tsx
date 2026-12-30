'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Trash2 } from 'lucide-react';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

const WORDS = {
  school: {
    path: 'schools',
    title: 'Delete this school?',
    text: 'Its page, photos, fees, messages, applications and reviews go for good. This cannot be undone.',
    paid: 'This school is on a paid plan; it ends too.',
  },
  institution: {
    path: 'institutions',
    title: 'Delete this institution?',
    text: 'Its page, courses, photos, messages and reviews go for good. This cannot be undone.',
    paid: 'This institution is on a paid plan; it ends too.',
  },
};

/** The question before anything is deleted: what goes, and that it is for good (owner, 2026-12-30: on every list). */
export function DeleteDialog({
  path,
  title,
  name,
  note,
  text,
  warn,
  onClose,
  onDeleted,
}: {
  /** What the API deletes, e.g. `/admin/users/<id>`. */
  path: string;
  title: string;
  name: string;
  /** Stands beside the name ("No. 20001", "5 courses"). */
  note?: string;
  text: string;
  warn?: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { pending, error, run } = useSubmit();
  const remove = async () => {
    if (await run(() => api(path, { method: 'DELETE' }))) onDeleted();
  };
  return (
    <Dialog.Root open onOpenChange={(o) => !o && !pending && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0a0a0a]/45 backdrop-blur-[3px]" />
        <Dialog.Content className="dash-main fixed top-1/2 left-1/2 z-50 max-h-[92dvh] w-[min(440px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[22px] bg-white p-5 text-ink outline-none sm:p-6">
          <Dialog.Title className="text-[21px] leading-tight font-extrabold tracking-tight">
            {title}
          </Dialog.Title>
          <p className="mt-3 font-bold break-words">
            {name} {note && <span className="font-medium text-muted">· {note}</span>}
          </p>
          <Dialog.Description className="mt-1.5 text-[15px] leading-relaxed text-muted">
            {text}
          </Dialog.Description>
          {warn && (
            <p className="mt-3 rounded-[12px] bg-warn-bg p-3 text-[14.5px] font-semibold text-warn">{warn}</p>
          )}
          <div className="empty:hidden [&:not(:empty)]:mt-3">
            <FormAlert>{error}</FormAlert>
          </div>
          <div className="mt-5 flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={pending}>
              Keep it
            </Button>
            <Button variant="danger" className="flex-1" onClick={() => void remove()} disabled={pending}>
              {pending ? 'Deleting…' : 'Delete'}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The bin at the end of a line. */
export function DeleteButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="min-w-11 shrink-0 px-0 text-bad"
      title="Delete"
      onClick={onClick}
    >
      <Trash2 className="size-4" aria-hidden />
      <span className="sr-only">Delete {name}</span>
    </Button>
  );
}

/** "Delete this school?" (owner, 2026-12-29; institutions too). */
export function DeleteListing({
  kind,
  listing,
  onClose,
  onDeleted,
}: {
  kind: keyof typeof WORDS;
  /** `note` stands beside the name ("No. 20001", "5 courses"). */
  listing: { id: string; name: string; note: string; planCode: string; team: number };
  onClose: () => void;
  onDeleted: () => void;
}) {
  const words = WORDS[kind];
  return (
    <DeleteDialog
      path={`/admin/${words.path}/${listing.id}`}
      title={words.title}
      name={listing.name}
      note={listing.note}
      text={words.text}
      warn={[listing.planCode !== 'FREE' && words.paid, listing.team > 0 && 'Its own team uses this page.']
        .filter(Boolean)
        .join(' ')}
      onClose={onClose}
      onDeleted={onDeleted}
    />
  );
}
