'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

/** "Delete this school?": asks once more, because it cannot be undone (owner, 2026-12-29). */
export function DeleteSchool({
  school,
  onClose,
  onDeleted,
}: {
  school: { id: string; name: string; schoolNo: number; planCode: string; team: number };
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { pending, error, run } = useSubmit();
  const remove = async () => {
    if (await run(() => api(`/admin/schools/${school.id}`, { method: 'DELETE' }))) onDeleted();
  };
  return (
    <Dialog.Root open onOpenChange={(o) => !o && !pending && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0a0a0a]/45 backdrop-blur-[3px]" />
        <Dialog.Content className="dash-main fixed top-1/2 left-1/2 z-50 max-h-[92dvh] w-[min(440px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[22px] bg-white p-5 text-ink outline-none sm:p-6">
          <Dialog.Title className="text-[21px] leading-tight font-extrabold tracking-tight">
            Delete this school?
          </Dialog.Title>
          <p className="mt-3 font-bold break-words">
            {school.name} <span className="font-medium text-muted">· No. {school.schoolNo}</span>
          </p>
          <Dialog.Description className="mt-1.5 text-[15px] leading-relaxed text-muted">
            Its page, photos, fees, messages, applications and reviews go for good. This cannot be undone.
          </Dialog.Description>
          {(school.team > 0 || school.planCode !== 'FREE') && (
            <p className="mt-3 rounded-[12px] bg-warn-bg p-3 text-[14.5px] font-semibold text-warn">
              {[
                school.planCode !== 'FREE' && 'This school is on a paid plan.',
                school.team > 0 && 'Its own team uses this page.',
              ]
                .filter(Boolean)
                .join(' ')}
            </p>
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
