import { z } from 'zod';
import { phoneSchema } from './schemas';
import { SCHOOL_LEVELS } from './constants';

/** What EgoSMS asks for one SMS when nothing else is known (help.pahappa.com/egosms-faq, read 2026-12-29). */
export const SMS_PRICE_UGX = 35;
/** News by SMS only between these hours in Kampala. The law forbids 19:00 to 06:00 (S.I. of 2019, regulation 19). */
export const SMS_HOURS = { from: 7, to: 18 } as const;
/** Longest news SMS: 3 parts, each of them paid. */
export const SMS_MAX_PARTS = 3;

const GSM = /^[\n\r !"#$%&'()*+,\-./0-9:;<=>?@A-Z_a-z£¥èéùìòÇØøÅåÄÖÑÜ§¿äöñüà¡Æ榤ΔΦΓΛΩΠΨΣΘΞ]*$/;
const DOUBLE = /[\^{}\\[\]~|€]/g;

/** Phones and word processors put in signs that make an SMS cost double: plain ones in their place. */
export const plainSms = (text: string) =>
  text
    .replace(/[‘’‚′`]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/\u00a0/g, ' ')
    .trim();

/** Into how many paid parts a text is cut: 160 signs, 153 each when longer; 70 / 67 with emoji or other letters. */
export function smsParts(text: string): { length: number; parts: number; special: boolean } {
  const rest = text.replace(DOUBLE, '');
  const special = !GSM.test(rest);
  const length = special ? text.length : rest.length + (text.length - rest.length) * 2;
  const [one, more] = special ? [70, 67] : [160, 153];
  return { length, special, parts: length === 0 ? 0 : length <= one ? 1 : Math.ceil(length / more) };
}

/** Words that change for each school. */
export const SMS_WORDS = ['{school}', '{district}'] as const;
export const fillSms = (text: string, x: { school: string; district: string }) =>
  text.replaceAll('{school}', x.school).replaceAll('{district}', x.district);

/** Ready messages. `link` is our short address (…/join), prices are the live ones. */
export const smsTemplates = (link: string, price: { standard: string; premium: string }) => [
  {
    key: 'check',
    name: 'Check your page',
    when: 'The first SMS. Schools correct their page and open an account.',
    text: `{school} is on SchoolsPortal UG. Check your fees and photos, free: ${link}`,
  },
  {
    key: 'admissions',
    name: 'New term',
    when: 'Before each term, when parents look for schools.',
    text: `Parents are looking for schools for the new term. Show them your fees and open classes, free: ${link}`,
  },
  {
    key: 'results',
    name: 'UNEB results',
    when: 'After PLE, UCE or UACE results come out.',
    text: `UNEB results are out. Add yours to your page on SchoolsPortal UG so that parents see them: ${link}`,
  },
  {
    key: 'standard',
    name: 'Offer: Standard',
    when: 'To schools that already use their free page.',
    text: `Let parents WhatsApp you and apply online from your school page. Standard is ${price.standard}/= a term: ${link}`,
  },
  {
    key: 'premium',
    name: 'Offer: Premium',
    when: 'To schools that want to stand out before the term.',
    text: `Video, 20 photos and a Featured place for {school}. Premium is ${price.premium}/= a term: ${link}`,
  },
  {
    key: 'thanks',
    name: 'Thank you',
    when: 'At the end of a term. Nothing to sell, good for trust.',
    text: 'Thank you for this term from SchoolsPortal UG. We wish {school} a good holiday.',
  },
];

export const SMS_NUMBERS = ['MAIN', 'DIRECTOR', 'BURSAR'] as const;
/** How a school said that it wants our news. Kept with the date, to show it when somebody asks. */
export const SMS_AGREED_HOW = ['FORM', 'CALL', 'VISIT', 'WHATSAPP', 'EMAIL', 'ACCOUNT'] as const;
export const SMS_AGREED_LABEL: Record<(typeof SMS_AGREED_HOW)[number], string> = {
  FORM: 'On a form they filled in',
  CALL: 'On a phone call',
  VISIT: 'When I visited them',
  WHATSAPP: 'On WhatsApp',
  EMAIL: 'By email',
  ACCOUNT: 'When they made their account',
};

export const smsAudienceSchema = z.object({
  kind: z.enum(['SCHOOL', 'INSTITUTION', 'ALL']).default('SCHOOL'),
  districts: z.array(z.string().max(60)).max(150).default([]),
  levels: z.array(z.enum(SCHOOL_LEVELS)).max(4).default([]),
  /** NONE: nobody manages the page yet. TEAM: it has an account. */
  account: z.enum(['ANY', 'NONE', 'TEAM']).default('ANY'),
  plan: z.enum(['ANY', 'FREE', 'PAID']).default('ANY'),
  numbers: z.array(z.enum(SMS_NUMBERS)).min(1, 'Pick at least one').default(['MAIN']),
});
export type SmsAudience = z.infer<typeof smsAudienceSchema>;

const body = z
  .string()
  .max(480, 'Too long')
  .transform(plainSms)
  .refine((t) => t.length >= 10, 'Write the message');
export const smsCountSchema = z.object({
  audience: smsAudienceSchema,
  body: z.string().max(480).default(''),
});
export const smsSendSchema = z.object({ audience: smsAudienceSchema, body });
export const smsTestSchema = z.object({ body });
export const smsAgreeSchema = z.object({
  audience: smsAudienceSchema,
  how: z.enum(SMS_AGREED_HOW),
  sure: z.literal(true, { errorMap: () => ({ message: 'Tick this only when it is true' }) }),
});
export const smsStopSchema = z.object({ phone: phoneSchema });
