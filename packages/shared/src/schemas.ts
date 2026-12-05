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
