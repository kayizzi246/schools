import type { SiteContent } from '@edu/shared';
import { displayPhone } from './format';
import { waLink } from './whatsapp';

type C = Pick<SiteContent, 'email' | 'phone' | 'whatsapp'>;

/** The address the site starts with ("…@example.ug") reaches nobody: treated as not filled in. */
export const realEmail = (email: string) => (/@example\./i.test(email) ? '' : email);

/** One link to reach us, the quickest first: WhatsApp, phone, email. Null while Dashboard → Website has none. */
export function contactHref(c: C, text = 'Hello SchoolsPortal UG,'): string | null {
  if (c.whatsapp) return waLink(c.whatsapp, text);
  if (c.phone) return `tel:${c.phone}`;
  const email = realEmail(c.email);
  return email ? `mailto:${email}?body=${encodeURIComponent(text)}` : null;
}

/** The same in words, for the legal pages. */
export const contactWords = (c: C) =>
  realEmail(c.email) || (c.phone || c.whatsapp ? displayPhone(c.phone || c.whatsapp) : 'us');
