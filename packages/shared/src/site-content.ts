import { z } from 'zod';
import { normalizeUgPhone } from './phone';

/**
 * Words and contacts of the public website that the super admin edits (Dashboard → Website; owner, 2026-12-19).
 * Kept as one settings row; these defaults are used until it is saved, and when the API is down.
 */
export const SITE_CONTENT_DEFAULTS = {
  /* Home: title and text */
  heroBefore: 'Find the',
  /** Drawn in light green with the orange stroke. */
  heroHighlight: 'right school',
  heroAfter: 'for your child',
  heroText:
    'Compare schools, universities and colleges across Uganda, with real fees, reviews and results, all checked by our team.',
  heroTextPhone: 'Real fees, reviews and results, checked by our team.',
  /* Home: strip above the menu */
  stripOn: true,
  stripTitle: 'New year, new students.',
  stripText: 'List your school free, verified within 2 working days',
  stripTextPhone: 'List your school free',
  stripButton: 'List now',
  /* Contacts: footer, legal pages and the dashboard's help link */
  email: 'support@example.ug',
  phone: '',
  whatsapp: '',
  address: '',
  facebook: '',
  x: '',
  linkedin: '',
  youtube: '',
  /* Footer */
  footerText: 'Verified schools, universities, colleges and study materials across Uganda.',
};
export type SiteContent = typeof SITE_CONTENT_DEFAULTS;

const text = (max: number) => z.string().trim().min(1, 'Please fill this in').max(max);
const phone = z
  .string()
  .trim()
  .max(20)
  .transform((v, ctx) => {
    if (!v) return '';
    const p = normalizeUgPhone(v);
    if (p) return p;
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid Ugandan phone number' });
    return z.NEVER;
  });
/** A link to our page on one social site. Only https and only that site, so no other link can be slipped in. */
const social = (name: string, ...hosts: string[]) =>
  z
    .string()
    .trim()
    .max(200)
    .refine(
      (v) =>
        !v ||
        new RegExp(`^https://([\\w-]+\\.)*(${hosts.join('|').replace(/\./g, '\\.')})(/\\S*)?$`, 'i').test(v),
      `Paste the full ${name} link, starting with https://`,
    );

export const siteContentSchema = z.object({
  heroBefore: z.string().trim().max(40),
  heroHighlight: text(24),
  heroAfter: z.string().trim().max(40),
  heroText: text(220),
  heroTextPhone: text(120),
  stripOn: z.boolean(),
  stripTitle: text(50),
  stripText: text(90),
  stripTextPhone: text(40),
  stripButton: text(20),
  email: z.string().trim().email('Enter a valid email address').max(120),
  phone,
  whatsapp: phone,
  address: z.string().trim().max(120),
  facebook: social('Facebook', 'facebook.com', 'fb.com'),
  x: social('X', 'x.com', 'twitter.com'),
  linkedin: social('LinkedIn', 'linkedin.com'),
  youtube: social('YouTube', 'youtube.com', 'youtu.be'),
  footerText: text(160),
}) satisfies z.ZodType<SiteContent, z.ZodTypeDef, unknown>;
