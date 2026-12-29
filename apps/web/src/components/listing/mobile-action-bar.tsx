'use client';

import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { ActionBar, barBtn, barWords } from '@/components/listing/action-bar';
import { BRAND } from '@/lib/brand';
import { waLink } from '@/lib/whatsapp';

/**
 * Phones and tablets (below 1024px): once the visitor scrolls past the top of a university or course page, the price
 * and the two main actions stay in reach: "Ask" (jumps to the message form) and WhatsApp (when there is a number).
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

  return (
    <ActionBar label="Contact" price={price} note={priceLabel} hidden={!show}>
      {whatsapp && (
        <a
          href={waLink(
            whatsapp,
            `Hello ${name}, I found you on ${BRAND} and would like to ask about admissions.`,
          )}
          target="_blank"
          rel="noopener noreferrer"
          className={`${barBtn} bg-[#15803d] text-white hover:bg-[#166534]`}
        >
          <WhatsAppIcon className="size-5 shrink-0" />
          <span className={barWords}>WhatsApp</span>
        </a>
      )}
      <a href="#enquiry" className={`${barBtn} bg-orange text-on-orange hover:bg-orange-hover`}>
        <Send className="size-4 shrink-0" aria-hidden /> {ask}
      </a>
    </ActionBar>
  );
}
