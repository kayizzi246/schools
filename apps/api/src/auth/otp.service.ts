import { BadRequestException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { OtpPurpose } from '@edu/db';
import { hmac, safeEqual, sixDigitCode, randomToken } from '../common/crypto';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
/** Codes per phone in 15 minutes, all purposes together (sign-up, login, reset...). */
const MAX_SENDS_PER_WINDOW = 5;
const SEND_WINDOW_MS = 15 * 60 * 1000;
const MIN_GAP_MS = 30 * 1000;
/** Wrong codes allowed per phone in 24 hours, over all its codes (stops slow guessing). */
export const MAX_WRONG_PER_DAY = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

/** How long a right code counts as proof for "Manage my school". */
const PROOF_MS = 30 * 60 * 1000;

@Injectable()
export class OtpService {
  constructor(private readonly prisma: PrismaService) {}

  private hash(phone: string, purpose: OtpPurpose, code: string) {
    return hmac(env.JWT_REFRESH_SECRET, `${phone}|${purpose}|${code}`);
  }

  /** Create a code for a phone. Enforces per-phone send limits. Returns the plain code (to send by SMS). */
  async create(phone: string, purpose: OtpPurpose, opts: { longToken?: boolean; ttlMs?: number } = {}) {
    // Whole-site cap per day: a script looping over phone numbers cannot empty the SMS balance.
    const sentToday = await this.prisma.otpCode.count({
      where: { createdAt: { gte: new Date(Date.now() - DAY_MS) } },
    });
    if (sentToday >= env.SMS_DAILY_CAP) {
      throw new HttpException(
        'We cannot send codes right now. Please try again later or log in with your password.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    // Per phone, over every purpose (login, sign-up, reset...): one number cannot be flooded with SMS.
    const since = new Date(Date.now() - SEND_WINDOW_MS);
    const recent = await this.prisma.otpCode.findMany({
      where: { phone, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
    });
    if (recent.length >= MAX_SENDS_PER_WINDOW) {
      throw new HttpException(
        'Too many codes requested. Please wait 15 minutes and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const lastSame = recent.find((r) => r.purpose === purpose);
    if (lastSame && Date.now() - lastSame.createdAt.getTime() < MIN_GAP_MS) {
      throw new HttpException(
        'Please wait 30 seconds before requesting another code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const code = opts.longToken ? randomToken(24) : sixDigitCode();
    // Only the newest code is valid.
    await this.prisma.otpCode.updateMany({
      where: { phone, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    await this.prisma.otpCode.create({
      data: {
        phone,
        purpose,
        codeHash: this.hash(phone, purpose, code),
        expiresAt: new Date(Date.now() + (opts.ttlMs ?? OTP_TTL_MS)),
      },
    });
    return code;
  }

  /** Check a code. Counts attempts; max 5 tries per code. Consumes the code on success. */
  async verify(phone: string, purpose: OtpPurpose, code: string) {
    const row = await this.prisma.otpCode.findFirst({
      where: { phone, purpose, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!row || row.expiresAt < new Date())
      throw new BadRequestException('The code has expired. Request a new one.');
    if (row.attempts >= OTP_MAX_ATTEMPTS)
      throw new BadRequestException('Too many wrong attempts. Request a new code.');
    const wrong = await this.prisma.otpCode.aggregate({
      where: { phone, createdAt: { gte: new Date(Date.now() - DAY_MS) } },
      _sum: { attempts: true },
    });
    if ((wrong._sum.attempts ?? 0) >= MAX_WRONG_PER_DAY)
      throw new HttpException(
        'Too many wrong codes today. Please try again tomorrow or log in with your password.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    // Count the try first, in one step, so guesses sent at the same moment cannot all be checked.
    const counted = await this.prisma.otpCode.updateMany({
      where: { id: row.id, consumedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (!counted.count) throw new BadRequestException('Too many wrong attempts. Request a new code.');
    const ok = safeEqual(row.codeHash, this.hash(phone, purpose, code));
    if (!ok) {
      const left = OTP_MAX_ATTEMPTS - row.attempts - 1;
      throw new BadRequestException(
        left > 0 ? `Wrong code. ${left} attempt(s) left.` : 'Too many wrong attempts. Request a new code.',
      );
    }
    // A right code is not a wrong try, and works once.
    const used = await this.prisma.otpCode.updateMany({
      where: { id: row.id, consumedAt: null },
      data: { consumedAt: new Date(), provenAt: new Date(), attempts: { decrement: 1 } },
    });
    if (!used.count) throw new BadRequestException('The code has expired. Request a new one.');
    return true;
  }

  /** Did the holder of this phone type in an SMS code just now? Password resets do not count: they can go by email. */
  async provenLately(phone: string) {
    const since = new Date(Date.now() - PROOF_MS);
    return (
      (await this.prisma.otpCode.count({
        where: { phone, purpose: { not: 'RESET_PASSWORD' }, provenAt: { gte: since } },
      })) > 0
    );
  }
}
