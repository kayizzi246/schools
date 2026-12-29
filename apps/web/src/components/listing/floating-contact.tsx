import { ClipboardList, Phone } from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { ActionBar, barBtn, barWords } from '@/components/listing/action-bar';
import { BRAND } from '@/lib/brand';
import { ugx } from '@/lib/format';
import { waLink } from '@/lib/whatsapp';

/**
 * Phones and tablets (below 1024px): "Apply", "Call" and "WhatsApp" always in reach on a school page (laptops have the
 * contact card beside the photos). Shows only the ways the school has a number for.
 */
export function FloatingContact({
  whatsapp,
  phone,
  name,
  apply = false,
  fee,
}: {
  whatsapp: string | null;
  phone: string | null;
  name: string;
  /** The school takes online applications: "Apply" opens the form (ApplyOnline listens to #apply). */
  apply?: boolean;
  /** The lowest fee, on the left of the bar. */
  fee?: number | null;
}) {
  const buttons = [apply, phone, whatsapp].filter(Boolean).length;
  if (!buttons) return null;
  return (
    <ActionBar
      label="Contact the school"
      price={fee ? ugx(fee) : null}
      note="Fees from"
      crowded={buttons > 2}
    >
      {apply && (
        <a href="#apply" className={`${barBtn} bg-orange text-on-orange hover:bg-orange-hover`}>
          <ClipboardList className="size-[18px] shrink-0 max-[359px]:hidden" aria-hidden /> Apply
        </a>
      )}
      {phone && (
        <a
          href={`tel:${phone.replace(/[^\d+]/g, '')}`}
          className={`${barBtn} bg-navy text-white hover:bg-navy-deep ${buttons === 1 ? 'min-w-[120px]' : ''}`}
        >
          <Phone className="size-[18px] shrink-0" aria-hidden /> Call
        </a>
      )}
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
          <span className={buttons > 1 ? barWords : undefined}>WhatsApp</span>
        </a>
      )}
    </ActionBar>
  );
}
