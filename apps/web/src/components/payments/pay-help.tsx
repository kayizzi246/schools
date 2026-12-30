'use client';

import { Phone } from 'lucide-react';
import type { SiteContent } from '@edu/shared';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { displayPhone } from '@/lib/format';
import { useApi } from '@/lib/use-api';
import { waLink } from '@/lib/whatsapp';

const link = 'inline-flex min-h-11 items-center gap-1.5 font-bold text-navy underline underline-offset-4';

/** Somebody to ask while paying: our phone and WhatsApp (Dashboard → Website), or nothing when none is filled in. */
export function PayHelp({ reference }: { reference?: string }) {
  const { data } = useApi<SiteContent>('/site-content');
  if (!data?.phone && !data?.whatsapp) return null;
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-4 text-[15px] text-ink">
      Need help?
      {data.phone && (
        <a href={`tel:${data.phone}`} className={link}>
          <Phone className="size-4" aria-hidden /> {displayPhone(data.phone)}
        </a>
      )}
      {data.whatsapp && (
        <a
          href={waLink(data.whatsapp, `Hello, I need help to pay${reference ? ` (${reference})` : ''}.`)}
          target="_blank"
          rel="noopener noreferrer"
          className={link}
        >
          <WhatsAppIcon /> WhatsApp
        </a>
      )}
    </p>
  );
}
