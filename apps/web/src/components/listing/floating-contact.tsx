import { Phone } from 'lucide-react';
import { WhatsAppIcon } from '@/components/dashboard/whatsapp-reply';
import { waLink } from '@/lib/whatsapp';
import { BRAND } from '@/lib/brand';

/**
 * Phones and tablets (below 1024px): a bar pinned to the bottom of the screen with "Call" and "WhatsApp" side by
 * side, so a parent can reach the school from anywhere on the page (laptops have the contact card beside the
 * content). Shows only the ways the listing has a number for. While it is on the page, `--action-bar-h` (globals.css)
 * lifts the compare tab and back-to-top button above it.
 */
export function FloatingContact({
  whatsapp,
  phone,
  name,
}: {
  whatsapp: string | null;
  phone: string | null;
  name: string;
}) {
  if (!whatsapp && !phone) return null;
  const btn =
    'inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[9px] px-3 text-[16.5px] font-bold text-white focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none active:scale-[.98]';
  return (
    <>
      <div aria-hidden className="h-[72px] lg:hidden" />
      <nav
        aria-label="Contact the school"
        className="contact-bar fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white px-3 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden"
      >
        <div className="mx-auto flex max-w-xl gap-2">
          {phone && (
            <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={`${btn} bg-navy hover:bg-navy-deep`}>
              <Phone className="size-[18px]" aria-hidden /> Call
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
              className={`${btn} bg-[#15803d] hover:bg-[#166534]`}
            >
              <WhatsAppIcon className="size-5" /> WhatsApp
            </a>
          )}
        </div>
      </nav>
    </>
  );
}
