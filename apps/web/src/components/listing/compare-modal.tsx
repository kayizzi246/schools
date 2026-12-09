'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ExternalLink, Scale, X } from 'lucide-react';
import { CompareTable } from './compare-table';

/**
 * The comparison in a pop-up (opened by "Compare now" in the compare tray). A sheet from the bottom on phones, a large
 * centred window on bigger screens. The table loads only while it is open. Escape, the close button or a click on the
 * dim backdrop closes it.
 */
export function CompareModal({ open, onClose, href }: { open: boolean; onClose: () => void; href: string }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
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
      className="mx-0 mt-auto mb-0 h-[92dvh] max-h-none w-full max-w-none overflow-hidden rounded-t-[22px] bg-page p-0 text-ink backdrop:bg-[#100e0f]/60 backdrop:backdrop-blur-[2px] open:animate-[review-pop_200ms_cubic-bezier(0.23,1,0.32,1)] motion-reduce:open:animate-none sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:w-[min(1100px,calc(100vw-32px))] sm:rounded-[22px]"
    >
      <div className="flex h-full flex-col sm:max-h-[90dvh]">
        <div className="flex items-center gap-3 bg-[#100e0f] px-4 py-3 text-white sm:px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange text-on-orange">
            <Scale className="size-[18px]" aria-hidden />
          </span>
          <h2 id="compare-modal-title" className="min-w-0 flex-1 text-[18px] font-[900] text-white">
            Compare side by side
          </h2>
          <Link
            href={href}
            onClick={onClose}
            className="hidden min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-white/85 hover:bg-white/10 hover:text-white sm:inline-flex"
          >
            Open full page <ExternalLink className="size-3.5" aria-hidden />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close compare"
            className="grid size-10 place-items-center rounded-full text-white/85 hover:bg-white/10 hover:text-white"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5 sm:py-4">
          {open && <CompareTable />}
        </div>
      </div>
    </dialog>
  );
}
