import { Phone } from 'lucide-react';
import { WhatsAppIcon, waLink } from '@/components/dashboard/whatsapp-reply';

/**
 * "WhatsApp us" and "Call us", floating at the bottom left of a profile on phones and tablets (laptops have the
 * contact card beside the content), so a parent can
 * reach the school from anywhere on the page. Shows only the ways the listing has a number for.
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
  const pill =
    'inline-flex min-h-12 items-center gap-2 rounded-full px-4 text-[14px] font-bold transition-transform duration-200 hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-orange/60 focus-visible:outline-none active:scale-[.97] motion-reduce:transition-none';
  return (
    <>
      <div aria-hidden className="h-16 lg:hidden" />
      <nav
        aria-label="Contact the school"
        className="fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-3 z-40 flex lg:hidden flex-col items-start gap-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-500 sm:bottom-6 sm:left-6 sm:flex-row"
      >
        {whatsapp && (
          <a
            href={waLink(
              whatsapp,
              `Hello ${name}, I found you on Education Listing and would like to ask about admissions.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className={`${pill} bg-[#1fa855] text-white hover:bg-[#178a45]`}
          >
            <WhatsAppIcon className="size-5" /> WhatsApp us
          </a>
        )}
        {phone && (
          <a
            href={`tel:${phone.replace(/[^\d+]/g, '')}`}
            className={`${pill} bg-navy text-white hover:bg-navy-deep`}
          >
            <Phone className="size-4" aria-hidden /> Call us
          </a>
        )}
      </nav>
    </>
  );
}
