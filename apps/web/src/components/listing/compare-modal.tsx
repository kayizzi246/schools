'use client';

import { useEffect, useRef } from 'react';
import { CompareTable } from './compare-table';

/**
 * The comparison, only ever in a pop-up (opened by "Compare now" in the tray or any #compare link; there is no page).
 * A sheet from the bottom on phones and tablets, a wide centred window on laptops that never grows past the screen.
 * The content loads only while it is open. Escape, the close button or a click on the dim backdrop closes it.
 */
export function CompareModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.querySelector('h2')?.focus(); // the title, so no button shows a focus ring on opening
    }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="compare-modal-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="mx-0 mt-auto mb-0 max-h-none w-full max-w-none overflow-hidden rounded-t-[22px] bg-white p-0 text-ink backdrop:bg-[#0a0a0a]/45 backdrop:backdrop-blur-[3px] open:animate-[review-pop_200ms_cubic-bezier(0.23,1,0.32,1)] motion-reduce:open:animate-none lg:m-auto lg:w-[min(1280px,calc(100vw-32px))] lg:rounded-[22px]"
    >
      <div className="flex max-h-[min(780px,96dvh)] flex-col lg:max-h-[calc(100dvh-16px)]">
        {open && <CompareTable onClose={onClose} />}
      </div>
    </dialog>
  );
}
