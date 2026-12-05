import { BadRequestException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { OtpPurpose } from '@edu/db';
import { hmac, safeEqual, sixDigitCode, randomToken } from '../common/crypto';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_WINDOW = 3;
const SEND_WINDOW_MS = 15 * 60 * 1000;
const MIN_GAP_MS = 30 * 1000;

@Injectable()
export class OtpService {
  constructor(private readonly prisma: PrismaService) {}

  private hash(phone: string, purpose: OtpPurpose, code: string) {
    return hmac(env.JWT_REFRESH_SECRET, `${phone}|${purpose}|${code}`);
  }

  /** Create a code for a phone. Enforces per-phone send limits. Returns the plain code (to send by SMS). */
  async create(phone: string, purpose: OtpPurpose, opts: { longToken?: boolean; ttlMs?: number } = {}) {
    const since = new Date(Date.now() - SEND_WINDOW_MS);
    const recent = await this.prisma.otpCode.findMany({
      where: { phone, purpose, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
    });
    if (recent.length >= MAX_SENDS_PER_WINDOW) {
      throw new HttpException(
        'Too many codes requested. Please wait 15 minutes and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (recent[0] && Date.now() - recent[0].createdAt.getTime() < MIN_GAP_MS) {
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
    const ok = safeEqual(row.codeHash, this.hash(phone, purpose, code));
    if (!ok) {
      await this.prisma.otpCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
      const left = OTP_MAX_ATTEMPTS - row.attempts - 1;
      throw new BadRequestException(
        left > 0 ? `Wrong code. ${left} attempt(s) left.` : 'Too many wrong attempts. Request a new code.',
      );
    }
    await this.prisma.otpCode.update({ where: { id: row.id }, data: { consumedAt: new Date() } });
    return true;
  }
}
