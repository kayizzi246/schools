'use client';

import { useEffect, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { BRAND } from '@/lib/brand';

/**
 * Phones and tablets (below 1024px): once the user scrolls past the top of a profile, a bar pinned to the bottom of
 * the screen keeps the price and the two main actions in reach: "Ask" (jumps to the message form) and WhatsApp
 * (when the listing has a number). It sets `--action-bar-h` so the compare tab moves up above it, and leaves room at
 * the end of the page so it never covers the footer.
 */
export function MobileActionBar({
  priceLabel,
  price,
  ask = 'Ask the school',
  whatsapp,
  name,
}: {
  priceLabel: string;
  price: string;
  ask?: string;
  whatsapp?: string | null;
  name: string;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 560);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const small = window.matchMedia('(max-width: 1023px)').matches;
    root.style.setProperty('--action-bar-h', show && small ? '76px' : '0px');
    return () => {
      root.style.removeProperty('--action-bar-h');
    };
  }, [show]);

  const digits = whatsapp?.replace(/[^0-9]/g, '');
  const text = `Hello ${name}, I found you on ${BRAND} and would like to ask about admissions.`;

  return (
    <>
      <div aria-hidden className="h-20 lg:hidden" />
      <div
        className={
          'fixed inset-x-0 bottom-0 z-40 border-t border-[#e3e8ee] bg-white px-3 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] transition-transform duration-200 motion-reduce:transition-none lg:hidden ' +
          (show ? 'translate-y-0' : 'pointer-events-none translate-y-full')
        }
        aria-hidden={!show}
      >
        <div className="mx-auto flex max-w-xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-muted">{priceLabel}</p>
            <p className="truncate text-[16.5px] font-[800] text-[#0f2418]">{price}</p>
          </div>
          {digits && (
            <a
              href={`https://wa.me/${digits}?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={show ? undefined : -1}
              aria-label="Chat on WhatsApp"
              className="inline-flex h-12 min-w-12 shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-navy px-3.5 text-[15.5px] font-bold text-white active:scale-[.97]"
            >
              <MessageCircle className="size-5" aria-hidden />
              <span className="max-[419px]:sr-only">WhatsApp</span>
            </a>
          )}
          <a
            href="#enquiry"
            tabIndex={show ? undefined : -1}
            className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-[10px] bg-orange px-4 text-[15.5px] font-bold text-on-orange active:scale-[.97]"
          >
            <Send className="size-4" aria-hidden /> {ask}
          </a>
        </div>
      </div>
    </>
  );
}
