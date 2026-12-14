import { z } from 'zod';
import { CLASS_LABELS, SELF_REGISTER_ROLES } from './constants';
import { normalizeUgPhone } from './phone';

export const phoneSchema = z
  .string()
  .min(9)
  .max(20)
  .transform((v, ctx) => {
    const p = normalizeUgPhone(v);
    if (!p) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid Ugandan phone number' });
      return z.NEVER;
    }
    return p;
  });

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(100)
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/\d/, 'Include a number');

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .optional()
    .or(z.literal('').transform(() => undefined)),
  password: passwordSchema,
  role: z.enum(SELF_REGISTER_ROLES),
});
export const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(120),
  password: z.string().min(1).max(100),
});
export const verifyPhoneSchema = z.object({ phone: phoneSchema, code: z.string().regex(/^\d{6}$/) });
export const forgotPasswordSchema = z.object({ identifier: z.string().trim().min(3).max(120) });
export const resetPasswordSchema = z.object({
  identifier: z.string().trim().min(3).max(120),
  code: z.string().min(6).max(128),
  password: passwordSchema,
});

const allClasses = Object.values(CLASS_LABELS).flat() as string[];
export const enquirySchema = z
  .object({
    schoolId: z.string().optional(),
    institutionId: z.string().optional(),
    programmeId: z.string().optional(),
    classLabel: z.string().max(40).optional(),
    message: z.string().trim().min(5).max(2000),
    name: z.string().trim().min(2).max(80).optional(),
  })
  .refine((v) => Boolean(v.schoolId) !== Boolean(v.institutionId), {
    message: 'Choose one school or institution',
  })
  .refine((v) => !v.classLabel || allClasses.includes(v.classLabel) || v.classLabel.length <= 40);

export const reviewSchema = z.object({
  targetType: z.enum(['SCHOOL', 'INSTITUTION', 'MATERIAL']),
  targetId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type EnquiryInput = z.infer<typeof enquirySchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;

/** Log in with a one-time SMS code instead of a password. */
export const loginCodeRequestSchema = z.object({ phone: phoneSchema });
export const loginCodeSchema = verifyPhoneSchema;
/** Finish a Google sign-up: every account needs a confirmed phone number (SMS notifications). */
export const googleRegisterSchema = z.object({
  phone: phoneSchema,
  role: z.enum(SELF_REGISTER_ROLES),
});

/** Online application to a school (Standard / Premium plans). The parent's phone comes from their account. */
export const schoolApplicationSchema = z.object({
  schoolId: z.string().min(1).max(40),
  childName: z.string().trim().min(3, 'Enter the child’s full name').max(80),
  childDob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date')
    .refine((d) => {
      const t = Date.parse(`${d}T00:00:00Z`);
      return t > Date.UTC(1990, 0, 1) && t < Date.now();
    }, 'Pick a date in the past')
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  childGender: z.enum(['MALE', 'FEMALE']).nullable().optional(),
  classLabel: z.string().trim().min(1, 'Choose a class').max(40),
  boarding: z.enum(['DAY', 'BOARDING']).nullable().optional(),
  previousSchool: z.string().trim().max(120).nullable().optional(),
  parentName: z.string().trim().min(2, 'Enter your name').max(80),
  note: z.string().trim().max(1500).nullable().optional(),
});
export type SchoolApplicationInput = z.infer<typeof schoolApplicationSchema>;

export const applicationUpdateSchema = z.object({
  status: z.enum(['NEW', 'IN_REVIEW', 'ACCEPTED', 'REJECTED']),
  schoolNote: z.string().trim().max(1000).nullable().optional(),
});
export type ApplicationUpdateInput = z.infer<typeof applicationUpdateSchema>;

/** School video (Premium): a YouTube, Facebook or Vimeo link, shown as a player on the school page. */
export const videoUrlSchema = z.object({
  url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => videoEmbedUrl(v) !== null, 'Paste a YouTube, Facebook or Vimeo video link (https://…)')
    .nullable(),
});

/** The embeddable player URL for a YouTube / Vimeo / Facebook video link, or null if we cannot embed it. */
export function videoEmbedUrl(url: string): string | null {
  const m = /^https:\/\/([a-z0-9.-]+)(\/[^?#]*)?(?:\?([^#]*))?/i.exec(url.trim());
  if (!m) return null;
  const host = m[1]!.toLowerCase().replace(/^(www|m)\./, '');
  const path = m[2] ?? '/';
  const query = m[3] ?? '';
  const ok = (id: string | undefined) => (id && /^[\w-]{6,20}$/.test(id) ? id : null);
  if (host === 'youtu.be' || host === 'youtube.com') {
    const id =
      host === 'youtu.be'
        ? ok(path.slice(1).split('/')[0])
        : ok(/(?:^|&)v=([\w-]+)/.exec(query)?.[1] ?? /^\/(?:shorts|embed|live)\/([\w-]+)/.exec(path)?.[1]);
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === 'vimeo.com') {
    const id = /^\/(\d+)/.exec(path)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (
    (host === 'facebook.com' && /\/videos?\/|\/watch|\/reel\//.test(path + '?' + query)) ||
    host === 'fb.watch'
  )
    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url.trim())}&show_text=false`;
  return null;
}
