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

/** "1,135 primary schools", "1 primary school"; without a number when we could not count. */
export const howMany = (n: number | null, one: string, many = `${one}s`) =>
  n === null ? many : `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What Google shows under a school's name: what it is, where, and what makes a parent open it. */
export function schoolDescription(s: {
  name: string;
  kind: string;
  /** "Mixed Boarding"; empty when the school has not said. */
  category: string;
  district: string;
  fee: string | null;
  exam: { code: string; year: string; rank: number; of: number } | null;
  reviews: number;
  rating: number;
  phone: boolean;
}): string {
  const facts = [
    s.fee && `Fees from ${s.fee} per term.`,
    s.exam &&
      `${s.exam.code} ${s.exam.year}: no. ${s.exam.rank.toLocaleString('en-US')} of ${s.exam.of.toLocaleString('en-US')} schools.`,
    s.reviews > 0 && `Rated ${s.rating.toFixed(1)} of 5 by ${howMany(s.reviews, 'parent')}.`,
    s.phone && 'Phone number, admissions and schools close by.',
  ].filter(Boolean);
  return [`${s.name}, ${s.district}: ${[s.category, s.kind].filter(Boolean).join(' · ')}.`, ...facts].join(
    ' ',
  );
}

/** The district in the title, unless the name says it already ("Gayaza Junior School, Wakiso"). */
export const nameAndPlace = (name: string, district: string) =>
  name.toLowerCase().includes(district.toLowerCase()) ? name : `${name}, ${district}`;

/** Added to links by Facebook, Google and campaigns; they do not filter anything. */
const TRACKING = /^(utm_.+|fbclid|gclid|gbraid|wbraid|igshid|mc_cid|mc_eid|ref)$/;
export const hasFilters = (p: Record<string, string | undefined>) =>
  Object.entries(p).some(([k, v]) => v && !TRACKING.test(k));
