'use client';

import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

/** WhatsApp's own mark, so schools recognise the button at a glance. */
export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-4 fill-current', className)}>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.43 9.44-9.43 2.52 0 4.89.98 6.67 2.77a9.37 9.37 0 0 1 2.76 6.67c0 5.2-4.24 9.43-9.44 9.43m8.03-17.46A11.27 11.27 0 0 0 12.05.7C5.79.7.7 5.79.7 12.04c0 2 .52 3.95 1.52 5.67L.6 23.3l5.72-1.5a11.3 11.3 0 0 0 5.72 1.46h.01c6.25 0 11.34-5.09 11.35-11.34 0-3.03-1.18-5.88-3.32-8.02" />
    </svg>
  );
}

/** wa.me link with a ready greeting. Numbers in any format; only the digits are kept. */
export function waLink(phone: string, text: string) {
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}

/**
 * "Reply on WhatsApp": opens a chat with the parent, greeting ready. A new message is marked Replied at the
 * same time, so the reply time on the public page stays right.
 */
export function WhatsAppReply({
  phone,
  parent,
  from,
  enquiryId,
  status,
  onReplied,
  size = 'md',
  className,
}: {
  phone: string;
  parent: string;
  /** The school / institution name, used in the greeting. */
  from?: string;
  enquiryId?: string;
  status?: string;
  onReplied?: () => void;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const first = parent.split(' ')[0] || parent;
  const text = `Hello ${first}, thank you for your message${from ? ` to ${from}` : ''}. `;
  return (
    <a
      href={waLink(phone, text)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        if (enquiryId && status === 'NEW')
          void api(`/enquiries/${enquiryId}/status`, { method: 'PATCH', json: { status: 'REPLIED' } })
            .then(() => onReplied?.())
            .catch(() => undefined);
      }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#25d366] font-bold text-[#06371b] transition-[background-color,transform] duration-200 hover:bg-[#1ebe5b] focus-visible:ring-4 focus-visible:ring-[#25d366]/40 focus-visible:outline-none active:scale-[.97]',
        size === 'sm' ? 'min-h-10 px-3 text-[13.5px]' : 'min-h-11 px-4 text-[14.5px]',
        className,
      )}
    >
      <WhatsAppIcon className={size === 'sm' ? 'size-4' : 'size-[18px]'} />
      Reply on WhatsApp
      <span className="sr-only"> (opens WhatsApp)</span>
    </a>
  );
}
