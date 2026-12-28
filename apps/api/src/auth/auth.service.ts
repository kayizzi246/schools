import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { OtpPurpose, User } from '@edu/db';
import { hash, verify } from '@node-rs/argon2';
import {
  maskPhone,
  normalizeUgPhone,
  passwordSchema,
  type RegisterInput,
  type SelfRegisterRole,
} from '@edu/shared';
import { randomToken, sha256 } from '../common/crypto';
import type { GoogleProfile } from './google.service';
import { env } from '../config/env';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from './otp.service';

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

/** Without SMS (env SMS_ENABLED=false) codes cannot be sent, so these steps are skipped or refused. */
const NO_SMS = 'SMS codes are switched off for now. Please use your password.';
// A super admin number is protected: it can never be taken over by a sign-up / school registration.
const ADMIN_PHONE_BLOCK =
  'This number belongs to an administrator account and cannot be used to register. Please log in to the dashboard instead.';

const HAS_ACCOUNT = 'This number already has an account. Log in to continue with it.';

export type LoginOutcome =
  | { kind: 'ok'; user: User }
  | { kind: 'verify_phone'; phone: string }
  | { kind: 'verify_device'; phone: string };

export type GoogleOutcome = LoginOutcome | { kind: 'new' };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly notify: NotificationService,
  ) {}

  hashPassword(p: string) {
    return hash(p);
  }

  async register(input: RegisterInput) {
    const existing = await this.prisma.user.findUnique({ where: { phone: input.phone } });
    if (existing) await this.assertMayRegister(existing);
    if (input.email) {
      const byEmail = await this.prisma.user.findUnique({ where: { email: input.email } });
      if (byEmail && byEmail.id !== existing?.id)
        throw new ConflictException('This email is already used by another account.');
    }
    const passwordHash = await this.hashPassword(input.password);
    const data = { name: input.name, email: input.email ?? null, role: input.role, passwordHash };
    // Only a sign-up that was never finished (phone not confirmed) starts again with the same number.
    const user = existing
      ? await this.prisma.user.update({ where: { id: existing.id }, data })
      : await this.prisma.user.create({ data: { ...data, phone: input.phone } });
    return this.afterSignUp(user);
  }

  /**
   * A number with a confirmed account logs in; it never registers again. (From 2026-12-26 to 28 it could: anybody who
   * typed a school's number at sign-up replaced its password.)
   */
  private async assertMayRegister(existing: User) {
    if (existing.isPhoneVerified) throw new ConflictException(HAS_ACCOUNT);
    if (existing.role === 'SUPER_ADMIN') throw new ConflictException(ADMIN_PHONE_BLOCK);
    await this.assertNotInvited(existing.id);
  }

  /** Sign-up asks this when the number is typed, to offer "Continue with your account" (owner, 2026-12-28). */
  async hasAccount(phone: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { phone, isPhoneVerified: true } })) > 0;
  }

  /** A parent who logs in from the sign-up of a school or institution. Other roles stay as they are. */
  async becomeOwner(userId: string, role: 'SCHOOL_ADMIN' | 'INSTITUTION_ADMIN'): Promise<User> {
    await this.prisma.user.updateMany({ where: { id: userId, role: 'LEARNER' }, data: { role } });
    return this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
  }

  /**
   * Someone's school added this number to its team. With SMS, only the owner of the phone can finish the sign-up.
   * Without SMS anyone could type the number and get into the school, so only the invite link works.
   */
  private async assertNotInvited(userId: string) {
    if (env.SMS_ENABLED) return;
    if (await this.prisma.membership.count({ where: { userId } }))
      throw new ConflictException(
        'This number was added to a team. Ask the person who added you for your invite link.',
      );
  }

  /** With SMS: send the confirmation code. Without: the account is confirmed at once and the caller logs it in. */
  private async afterSignUp(
    user: User,
  ): Promise<{ phone: string; masked: string; user?: undefined } | { user: User }> {
    if (!env.SMS_ENABLED) return { user: await this.confirmPhone(user, null) };
    await this.sendOtp(user.phone, 'VERIFY_PHONE');
    return { phone: user.phone, masked: maskPhone(user.phone) };
  }

  async sendOtp(phone: string, purpose: OtpPurpose) {
    if (!env.SMS_ENABLED) throw new BadRequestException(NO_SMS);
    const code = await this.otp.create(phone, purpose);
    await this.notify.send({ phone, template: 'otp', data: { code }, channels: ['sms'] });
  }

  /** Confirms the phone, activates provider profile if needed, remembers the device. */
  async verifyPhone(phone: string, code: string, deviceId: string) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) throw new UnauthorizedException('Account not found');
    this.assertCanLogin(user, { smsCode: true });
    await this.otp.verify(phone, 'VERIFY_PHONE', code);
    return this.confirmPhone(user, deviceId);
  }

  private async confirmPhone(user: User, deviceId: string | null) {
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { isPhoneVerified: true },
    });
    if (updated.role === 'PROVIDER') {
      await this.prisma.providerProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, type: 'TEACHER', displayName: updated.name },
      });
    }
    if (deviceId) await this.rememberDevice(user.id, deviceId);
    if (!user.isPhoneVerified) {
      await this.notify.send({
        userId: user.id,
        template: 'welcome',
        data: { name: user.name },
        channels: ['email', 'inApp'],
      });
    }
    return updated;
  }

  async findByIdentifier(identifier: string) {
    const phone = normalizeUgPhone(identifier);
    if (phone) return this.prisma.user.findUnique({ where: { phone } });
    if (identifier.includes('@'))
      return this.prisma.user.findUnique({ where: { email: identifier.toLowerCase() } });
    return null;
  }

  async login(identifier: string, password: string, deviceId: string): Promise<LoginOutcome> {
    const user = await this.findByIdentifier(identifier);
    const generic = new UnauthorizedException('Wrong phone/email or password');
    if (!user) {
      await hash('timing-equaliser'); // keep response time similar for unknown accounts
      throw generic;
    }
    // A device this person logged in from before is not locked out: otherwise anyone could keep a school out by typing
    // wrong passwords for its number. The limit per visitor still holds there.
    const known = await this.isKnownDevice(user.id, deviceId);
    const tries = known ? 0 : await this.countTry(user.id);
    const ok = await verify(user.passwordHash, password).catch(() => false);
    if (!ok) {
      if (tries >= MAX_FAILED_LOGINS) await this.lock(user.id);
      throw generic;
    }
    if (user.status !== 'ACTIVE') throw new ForbiddenException('This account is suspended. Contact support.');
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });

    if (!user.isPhoneVerified) {
      if (!env.SMS_ENABLED) {
        // The password proved the account; without SMS the phone cannot be checked, so it is accepted.
        const confirmed = await this.confirmPhone(user, deviceId);
        await this.touchLogin(user.id, deviceId);
        return { kind: 'ok', user: confirmed };
      }
      await this.sendOtp(user.phone, 'VERIFY_PHONE');
      return { kind: 'verify_phone', phone: user.phone };
    }
    if (env.SMS_ENABLED && env.NEW_DEVICE_OTP && !(await this.isKnownDevice(user.id, deviceId))) {
      await this.sendOtp(user.phone, 'NEW_DEVICE');
      return { kind: 'verify_device', phone: user.phone };
    }
    await this.touchLogin(user.id, deviceId);
    return { kind: 'ok', user };
  }

  /**
   * Counts a password try before the password is checked, in one database step: many tries sent at the same moment
   * cannot all slip in under the limit. Throws while the account is locked.
   */
  private async countTry(userId: string): Promise<number> {
    const now = new Date();
    await this.prisma.user.updateMany({
      where: { id: userId, lockedUntil: { lte: now } },
      data: { lockedUntil: null, failedLoginCount: 0 },
    });
    const u = await this.prisma.user.update({
      where: { id: userId },
      data: { failedLoginCount: { increment: 1 } },
      select: { failedLoginCount: true, lockedUntil: true },
    });
    if (u.lockedUntil || u.failedLoginCount > MAX_FAILED_LOGINS) {
      const until = u.lockedUntil ?? (await this.lock(userId));
      const mins = Math.ceil((until.getTime() - Date.now()) / 60000);
      throw new ForbiddenException(
        `Too many failed attempts. Try again in ${mins} minute(s) or reset your password.`,
      );
    }
    return u.failedLoginCount;
  }

  private async lock(userId: string): Promise<Date> {
    const lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60000);
    await this.prisma.user.update({ where: { id: userId }, data: { lockedUntil } });
    return lockedUntil;
  }

  /** Sends a login code by SMS. Silent for unknown numbers, so it cannot be used to find accounts. */
  async requestLoginCode(phone: string) {
    if (!env.SMS_ENABLED) throw new BadRequestException(NO_SMS);
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user || user.status !== 'ACTIVE' || !user.isPhoneVerified) return;
    await this.sendOtp(phone, 'LOGIN');
  }

  /** Log in with the SMS code. Having the phone proves the device too, so no new-device check follows. */
  async loginWithCode(phone: string, code: string, deviceId: string) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user || !user.isPhoneVerified) throw new UnauthorizedException('The code is not valid');
    this.assertCanLogin(user, { smsCode: true });
    await this.otp.verify(phone, 'LOGIN', code);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });
    await this.touchLogin(user.id, deviceId);
    return user;
  }

  /**
   * Pass pop-up, step 1: phone number only. Sends an SMS code; the parent / student account is made in step 2,
   * once the code proves the phone (so a script cannot fill the database with numbers). Same answer for every
   * number, so it cannot reveal accounts.
   */
  async startPhoneSignIn(phone: string) {
    if (!env.SMS_ENABLED) throw new BadRequestException(NO_SMS);
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (user && user.status !== 'ACTIVE') return;
    await this.sendOtp(phone, 'LOGIN');
  }

  /** Pass pop-up, step 2: the SMS code proves the phone, confirms it and logs in (any role). */
  async finishPhoneSignIn(phone: string, code: string, deviceId: string) {
    const found = await this.prisma.user.findUnique({ where: { phone } });
    if (found) this.assertCanLogin(found, { smsCode: true });
    await this.otp.verify(phone, 'LOGIN', code);
    // First use of this number: make the parent / student account (no password: a random one nobody knows).
    const user =
      found ??
      (await this.prisma.user.create({
        data: {
          phone,
          name: 'Parent',
          role: 'LEARNER',
          passwordHash: await this.hashPassword(randomToken(32)),
        },
      }));
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { isPhoneVerified: true, failedLoginCount: 0, lockedUntil: null },
    });
    await this.touchLogin(user.id, deviceId);
    return updated;
  }

  /**
   * Pass pop-up without SMS: phone + password. A new number gets a parent / student account with that password
   * (phone accepted as is); a known number must give its password (same lock-out as the login page). Any role
   * can log in this way, always with its own password.
   */
  async phonePasswordSignIn(phone: string, password: string, deviceId: string) {
    if (env.SMS_ENABLED) throw new BadRequestException('Use the code we send by SMS.');
    const existing = await this.prisma.user.findUnique({ where: { phone } });
    if (!existing) {
      const strong = passwordSchema.safeParse(password);
      if (!strong.success)
        throw new BadRequestException(
          `New here? Choose a password: ${strong.error.issues[0]?.message.toLowerCase() ?? 'at least 8 characters'}.`,
        );
      const user = await this.prisma.user.create({
        data: {
          phone,
          name: 'Parent',
          role: 'LEARNER',
          passwordHash: await this.hashPassword(password),
          isPhoneVerified: true,
        },
      });
      await this.touchLogin(user.id, deviceId);
      return { user, created: true };
    }
    const out = await this.login(phone, password, deviceId);
    if (out.kind !== 'ok') throw new UnauthorizedException('Wrong phone or password');
    return { user: out.user, created: false };
  }

  /**
   * Google sign-in. Finds the account by Google id, or links it by a Google-verified email.
   * Returns kind 'new' when no account exists yet: the user then adds a phone number (googleRegister).
   */
  async googleLogin(g: GoogleProfile, deviceId: string): Promise<GoogleOutcome> {
    let user = await this.prisma.user.findUnique({ where: { googleId: g.sub } });
    if (!user && g.email && g.emailVerified) {
      const byEmail = await this.prisma.user.findUnique({ where: { email: g.email } });
      if (byEmail && !byEmail.googleId) {
        user = await this.prisma.user.update({
          where: { id: byEmail.id },
          data: { googleId: g.sub, isEmailVerified: true },
        });
      }
    }
    if (!user) return { kind: 'new' };
    this.assertCanLogin(user);
    if (!user.isPhoneVerified && !env.SMS_ENABLED) user = await this.confirmPhone(user, deviceId);
    if (!user.isPhoneVerified) {
      await this.sendOtp(user.phone, 'VERIFY_PHONE');
      return { kind: 'verify_phone', phone: user.phone };
    }
    await this.touchLogin(user.id, deviceId);
    return { kind: 'ok', user };
  }

  /** Creates the account on a first Google sign-in, then confirms the phone by SMS like a normal sign-up. */
  async googleRegister(g: GoogleProfile, phone: string, role: SelfRegisterRole) {
    const existing = await this.prisma.user.findUnique({ where: { phone } });
    if (existing) await this.assertMayRegister(existing);
    const linked = await this.prisma.user.findUnique({ where: { googleId: g.sub } });
    if (linked && linked.id !== existing?.id)
      throw new ConflictException('This Google account is already linked to another account.');
    const email = g.email && g.emailVerified ? g.email : null;
    if (email) {
      const byEmail = await this.prisma.user.findUnique({ where: { email } });
      if (byEmail && byEmail.id !== existing?.id)
        throw new ConflictException('This email is already used by another account.');
    }
    const data = {
      name: g.name,
      email,
      isEmailVerified: Boolean(email),
      googleId: g.sub,
      role,
      // No password yet: a random one nobody knows. The user can set one later with "Forgot password".
      passwordHash: await this.hashPassword(randomToken(32)),
    };
    const user = existing
      ? await this.prisma.user.update({ where: { id: existing.id }, data })
      : await this.prisma.user.create({ data: { ...data, phone } });
    return this.afterSignUp(user);
  }

  /**
   * The password lock-out does not apply to SMS-code logins: the code limits protect those, and otherwise anyone
   * could keep a school locked out of both ways in by typing wrong passwords for its number.
   */
  private assertCanLogin(user: User, opts: { smsCode?: boolean } = {}) {
    if (!opts.smsCode && user.lockedUntil && user.lockedUntil > new Date()) {
      const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new ForbiddenException(
        `Too many failed attempts. Try again in ${mins} minute(s) or reset your password.`,
      );
    }
    if (user.status !== 'ACTIVE') throw new ForbiddenException('This account is suspended. Contact support.');
  }

  async verifyDevice(phone: string, code: string, deviceId: string) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException('Account not found');
    await this.otp.verify(phone, 'NEW_DEVICE', code);
    await this.touchLogin(user.id, deviceId);
    return user;
  }

  /** Always succeeds from the caller's point of view (no account enumeration). */
  async forgotPassword(identifier: string) {
    const user = await this.findByIdentifier(identifier);
    if (!user) return;
    if (identifier.includes('@') && user.email) {
      const code = await this.otp.create(user.phone, 'RESET_PASSWORD', {
        longToken: true,
        ttlMs: 60 * 60 * 1000,
      });
      await this.notify.send({
        userId: user.id,
        email: user.email,
        template: 'password_reset',
        data: { code, email: user.email },
        channels: ['email'],
      });
    } else if (env.SMS_ENABLED) {
      await this.sendOtp(user.phone, 'RESET_PASSWORD');
    }
  }

  async resetPassword(identifier: string, code: string, password: string) {
    const user = await this.findByIdentifier(identifier);
    if (!user) throw new UnauthorizedException('The code is not valid');
    await this.otp.verify(user.phone, 'RESET_PASSWORD', code);
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await this.hashPassword(password),
        failedLoginCount: 0,
        lockedUntil: null,
        isPhoneVerified: identifier.includes('@') ? user.isPhoneVerified : true,
      },
    });
    await this.prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async isKnownDevice(userId: string, deviceId: string) {
    return Boolean(
      await this.prisma.knownDevice.findUnique({
        where: { userId_deviceHash: { userId, deviceHash: sha256(deviceId) } },
      }),
    );
  }

  private async rememberDevice(userId: string, deviceId: string) {
    await this.prisma.knownDevice.upsert({
      where: { userId_deviceHash: { userId, deviceHash: sha256(deviceId) } },
      update: { lastSeenAt: new Date() },
      create: { userId, deviceHash: sha256(deviceId) },
    });
  }

  async touchLogin(userId: string, deviceId: string) {
    await this.rememberDevice(userId, deviceId);
    await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: {
            school: { select: { id: true, name: true, slug: true, status: true } },
            institution: { select: { id: true, name: true, slug: true, status: true } },
          },
        },
        providerProfile: { select: { id: true, type: true, displayName: true, balanceUGX: true } },
        district: { select: { name: true, slug: true } },
      },
    });
    if (!user) throw new UnauthorizedException();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, failedLoginCount, lockedUntil, ...safe } = user;
    return safe;
  }
}
