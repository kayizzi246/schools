import type { Metadata } from 'next';
import { BRAND } from './brand';

export const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001';

/** The picture shown when a page without its own photo is shared (WhatsApp, Facebook). */
const SHARE_IMAGE = { url: '/images/share.jpg', width: 1200, height: 630, alt: BRAND };

/** What every page shares; Next fills in the page's own title and description. */
export const SHARE_DEFAULTS = {
  type: 'website',
  siteName: BRAND,
  locale: 'en_UG',
  images: [SHARE_IMAGE],
} satisfies Metadata['openGraph'];

/** Share card of one listing: its own name and photo. A page's `openGraph` replaces the one of the layout. */
export function shareCard(title: string, description: string, photo?: string | null): Metadata['openGraph'] {
  return {
    ...SHARE_DEFAULTS,
    title,
    description,
    images: photo ? [{ url: photo, alt: title }] : [SHARE_IMAGE],
  };
}

/** Added to links by Facebook, Google and campaigns; they do not filter anything. */
const TRACKING = /^(utm_.+|fbclid|gclid|gbraid|wbraid|igshid|mc_cid|mc_eid|ref)$/;
export const hasFilters = (p: Record<string, string | undefined>) =>
  Object.entries(p).some(([k, v]) => v && !TRACKING.test(k));
