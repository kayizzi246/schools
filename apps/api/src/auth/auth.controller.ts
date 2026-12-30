import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtService } from '@nestjs/jwt';
import {
  forgotPasswordSchema,
  googleRegisterSchema,
  homeFor,
  loginCodeRequestSchema,
  loginCodeSchema,
  loginSchema,
  maskPhone,
  phoneSchema,
  registerSchema,
  resetPasswordSchema,
  safeNextPath,
  verifyPhoneSchema,
} from '@edu/shared';
import type { User } from '@edu/db';
import type { Response } from 'express';
import { z } from 'zod';
import { emailReady } from '../notifications/providers';
import { randomToken, safeEqual } from '../common/crypto';
import { ZodPipe } from '../common/zod.pipe';
import { env, throttleFactor } from '../config/env';
import type { AppRequest, RequestUser } from '../common/request-user';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { ClaimService, type Kind } from './claim.service';
import { Auth, CurrentUser } from './decorators';
import { GoogleAuthService, type GoogleProfile } from './google.service';
import { TokenService } from './token.service';

const G_STATE = 'g_state';
const G_PENDING = 'g_pending';

const T = throttleFactor(1000);
const strict = { default: { limit: 10 * T, ttl: 60_000 } };
const otpLimit = { default: { limit: 5 * T, ttl: 60_000 } };

const claimPick = z.object({
  kind: z.enum(['school', 'institution']),
  id: z.string().min(1).max(40),
});
const claimCall = claimPick.extend({
  name: z
    .string()
    .trim()
    .min(2, 'Enter your name')
    .max(60)
    .regex(/^[\p{L}\p{M}\s.'-]+$/u, 'Letters only'),
  phone: phoneSchema,
});
const claimRef = claimPick.extend({ ref: z.string().regex(/^[0-9a-f]{32}$/) });
const claimEnter = claimRef.extend({
  code: z.string().regex(/^\d{6}$/),
  name: z.string().trim().min(2, 'Enter your name').max(80),
});

const updateMeSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().toLowerCase().email().optional().nullable(),
  districtId: z.string().optional().nullable(),
});
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8)
    .max(100)
    .regex(/[A-Za-z]/)
    .regex(/\d/),
});

@ApiTags('auth')
@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
    private readonly google: GoogleAuthService,
    private readonly claims: ClaimService,
    private readonly jwt: JwtService,
  ) {}

  private async startSession(user: User, req: AppRequest, res: Response) {
    const { token } = await this.tokens.issueRefresh(user.id, undefined, req.headers['user-agent']);
    this.tokens.setAuthCookies(res, this.tokens.signAccess(user), token);
    return { user: { id: user.id, name: user.name, role: user.role, phone: user.phone } };
  }

  @Post('auth/register')
  @Throttle(strict)
  async register(
    @Body(new ZodPipe(registerSchema)) body: z.infer<typeof registerSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    const out = await this.auth.register(body);
    if (!out.user) return out;
    await this.auth.touchLogin(out.user.id, did);
    return this.startSession(out.user, req, res);
  }

  /** Does this number have an account? Only yes or no, and few times a minute. */
  @Post('auth/phone-check')
  @HttpCode(200)
  @Throttle(strict)
  async phoneCheck(@Body(new ZodPipe(z.object({ phone: phoneSchema }))) body: { phone: string }) {
    return { registered: await this.auth.hasAccount(body.phone) };
  }

  /** Sign-up, "Is your school here?" (owner, 2026-12-29): search, pick, get a code on a number of the school, enter. */
  @Get('auth/claim/find')
  @Throttle({ default: { limit: 60 * T, ttl: 60_000 } })
  claimFind(@Query('q') q?: string, @Query('id') id?: string) {
    // "Claim this school" on its page: that one, without searching.
    if (typeof id === 'string' && id) return this.claims.one(id.slice(0, 60));
    return this.claims.find(typeof q === 'string' ? q.slice(0, 120) : '');
  }

  @Post('auth/claim/numbers')
  @HttpCode(200)
  @Throttle(strict)
  claimNumbers(@Body(new ZodPipe(claimPick)) b: { kind: Kind; id: string }) {
    return this.claims.numbers(b.kind, b.id);
  }

  @Post('auth/claim/call')
  @HttpCode(200)
  @Throttle(otpLimit)
  async claimCall(@Body(new ZodPipe(claimCall)) b: z.infer<typeof claimCall>) {
    await this.claims.askCall(b.kind, b.id, b.name, b.phone);
    return { ok: true };
  }

  @Post('auth/claim/code')
  @HttpCode(200)
  @Throttle(otpLimit)
  async claimCode(@Body(new ZodPipe(claimRef)) b: z.infer<typeof claimRef>) {
    await this.claims.codeFor(b.kind, b.id, b.ref);
    return { ok: true };
  }

  @Post('auth/claim')
  @HttpCode(200)
  @Throttle(otpLimit)
  async claimEnter(
    @Body(new ZodPipe(claimEnter)) b: z.infer<typeof claimEnter>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    return this.startSession(await this.claims.enter(b.kind, b.id, b.ref, b.code, b.name, did), req, res);
  }

  @Post('auth/verify-phone')
  @HttpCode(200)
  @Throttle(otpLimit)
  async verifyPhone(
    @Body(new ZodPipe(verifyPhoneSchema)) body: z.infer<typeof verifyPhoneSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    const user = await this.auth.verifyPhone(body.phone, body.code, did);
    return this.startSession(user, req, res);
  }

  @Post('auth/resend-otp')
  @HttpCode(200)
  @Throttle(otpLimit)
  async resend(
    @Body(
      new ZodPipe(
        z.object({
          phone: phoneSchema,
          purpose: z.enum(['VERIFY_PHONE', 'NEW_DEVICE', 'RESET_PASSWORD', 'LOGIN']),
        }),
      ),
    )
    body: {
      phone: string;
      purpose: 'VERIFY_PHONE' | 'NEW_DEVICE' | 'RESET_PASSWORD' | 'LOGIN';
    },
  ) {
    const user = await this.prisma.user.findUnique({ where: { phone: body.phone } });
    if (user) await this.auth.sendOtp(user.phone, body.purpose);
    return { ok: true };
  }

  @Post('auth/login')
  @HttpCode(200)
  @Throttle(strict)
  async login(
    @Body(new ZodPipe(loginSchema)) body: z.infer<typeof loginSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    const out = await this.auth.login(body.identifier, body.password, did);
    if (out.kind === 'verify_phone')
      return { next: 'verify_phone', phone: out.phone, masked: maskPhone(out.phone) };
    if (out.kind === 'verify_device')
      return { next: 'verify_device', phone: out.phone, masked: maskPhone(out.phone) };
    return this.startSession(out.user, req, res);
  }

  /** Which sign-in methods are switched on (the web shows the Google button only when it works). */
  @Get('auth/providers')
  @Header('Cache-Control', 'public, max-age=300') // same for everyone; changes only with a redeploy
  providers() {
    return {
      google: this.google.enabled,
      sms: env.SMS_ENABLED,
      email: emailReady(),
      pass: env.ACCESS_PASS_REQUIRED,
    };
  }

  @Post('auth/login/code/request')
  @HttpCode(200)
  @Throttle(otpLimit)
  async requestLoginCode(
    @Body(new ZodPipe(loginCodeRequestSchema)) body: z.infer<typeof loginCodeRequestSchema>,
  ) {
    await this.auth.requestLoginCode(body.phone);
    return { ok: true, masked: maskPhone(body.phone) };
  }

  @Post('auth/login/code')
  @HttpCode(200)
  @Throttle(otpLimit)
  async loginWithCode(
    @Body(new ZodPipe(loginCodeSchema)) body: z.infer<typeof loginCodeSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    const user = await this.auth.loginWithCode(body.phone, body.code, did);
    return this.startSession(user, req, res);
  }

  /** Step 1 of Google sign-in: send the browser to Google with a one-time state value. */
  @Get('auth/google')
  googleStart(@Query('next') next: string | undefined, @Res() res: Response) {
    if (!this.google.enabled) throw new NotFoundException('Google sign-in is not set up');
    const state = randomToken(18);
    const value = JSON.stringify({ state, next: safeNextPath(next) });
    res.cookie(G_STATE, value, { ...this.tempCookie(), maxAge: 10 * 60_000 });
    res.redirect(this.google.authUrl(state));
  }

  /** Step 2: Google sends the browser back here. Log in, or start the "add your phone" step for new users. */
  @Get('auth/google/callback')
  @Throttle(strict)
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Req() req: AppRequest,
    @Res() res: Response,
  ) {
    const web = env.WEB_ORIGIN.split(',')[0]!.replace(/\/$/, '');
    const fail = (reason: string) => res.redirect(`${web}/login?error=${reason}`);
    let saved: { state?: string; next?: string | null } = {};
    try {
      saved = JSON.parse(String(req.cookies?.[G_STATE] ?? '{}')) as typeof saved;
    } catch {
      /* treated as a missing state below */
    }
    res.clearCookie(G_STATE, this.tempCookie());
    if (!code || !state || !saved.state || !safeEqual(state, saved.state)) return fail('google');
    const next = safeNextPath(saved.next);
    try {
      const profile = await this.google.exchange(code);
      const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
      const out = await this.auth.googleLogin(profile, did);
      if (out.kind === 'new') {
        const pending = await this.jwt.signAsync(
          { typ: 'google_pending', ...profile },
          { secret: env.JWT_ACCESS_SECRET, expiresIn: '20m' },
        );
        res.cookie(G_PENDING, pending, { ...this.tempCookie(), maxAge: 20 * 60_000 });
        const q = new URLSearchParams(next ? { next } : {});
        return res.redirect(`${web}/register/google${q.size ? `?${q}` : ''}`);
      }
      if (out.kind === 'verify_phone' || out.kind === 'verify_device') {
        const q = new URLSearchParams({ phone: out.phone, purpose: 'VERIFY_PHONE' });
        if (next) q.set('next', next);
        return res.redirect(`${web}/verify?${q}`);
      }
      await this.startSession(out.user, req, res);
      return res.redirect(`${web}${next ?? homeFor(out.user.role)}`);
    } catch (e) {
      const suspended = e instanceof Error && 'status' in e && (e as { status: number }).status === 403;
      return fail(suspended ? 'blocked' : 'google');
    }
  }

  /** The name and email Google gave us, shown on the "add your phone" page. */
  @Get('auth/google/pending')
  async googlePending(@Req() req: AppRequest) {
    const g = await this.readPending(req);
    return { name: g.name, email: g.email };
  }

  /** Step 3 for new users: add a phone number; the SMS code then finishes sign-up at /verify. */
  @Post('auth/google/register')
  @HttpCode(200)
  @Throttle(strict)
  async googleRegister(
    @Body(new ZodPipe(googleRegisterSchema)) body: z.infer<typeof googleRegisterSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const g = await this.readPending(req);
    const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    const out = await this.auth.googleRegister(g, body.phone, body.role);
    res.clearCookie(G_PENDING, this.tempCookie());
    if (!out.user) return out;
    await this.auth.touchLogin(out.user.id, did);
    return this.startSession(out.user, req, res);
  }

  private async readPending(req: AppRequest): Promise<GoogleProfile> {
    const token = req.cookies?.[G_PENDING] as string | undefined;
    const expired = new UnauthorizedException('Your Google sign-in has expired. Please try again.');
    if (!token) throw expired;
    try {
      const p = await this.jwt.verifyAsync<GoogleProfile & { typ?: string }>(token, {
        secret: env.JWT_ACCESS_SECRET,
      });
      if (p.typ !== 'google_pending') throw expired;
      return { sub: p.sub, email: p.email, emailVerified: p.emailVerified, name: p.name };
    } catch {
      throw expired;
    }
  }

  private tempCookie() {
    return {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax' as const,
      domain: env.COOKIE_DOMAIN,
      // Keep any public path prefix (e.g. /backend on Vercel, where the API sits under the web domain).
      path: `${new URL(env.API_PUBLIC_URL).pathname.replace(/\/$/, '')}/auth`,
    };
  }

  @Post('auth/verify-device')
  @HttpCode(200)
  @Throttle(otpLimit)
  async verifyDevice(
    @Body(new ZodPipe(verifyPhoneSchema)) body: z.infer<typeof verifyPhoneSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    const user = await this.auth.verifyDevice(body.phone, body.code, did);
    return this.startSession(user, req, res);
  }

  @Post('auth/refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 30 * T, ttl: 60_000 } })
  async refresh(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.refresh_token as string | undefined;
    const out = token ? await this.tokens.rotate(token, req.headers['user-agent']) : null;
    if (!out) {
      this.tokens.clearAuthCookies(res);
      throw new UnauthorizedException('Session expired. Please log in again.');
    }
    this.tokens.setAuthCookies(res, this.tokens.signAccess(out.user), out.refresh);
    return { user: { id: out.user.id, name: out.user.name, role: out.user.role, phone: out.user.phone } };
  }

  @Post('auth/logout')
  @HttpCode(200)
  async logout(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.refresh_token as string | undefined;
    if (token) await this.tokens.revoke(token);
    this.tokens.clearAuthCookies(res);
    return { ok: true };
  }

  @Post('auth/forgot-password')
  @HttpCode(200)
  @Throttle(otpLimit)
  async forgot(@Body(new ZodPipe(forgotPasswordSchema)) body: z.infer<typeof forgotPasswordSchema>) {
    await this.auth.forgotPassword(body.identifier).catch((e: unknown) => {
      // Rate-limit errors are shown; everything else is hidden to avoid revealing which accounts exist.
      if (e instanceof Error && 'status' in e && (e as { status: number }).status === 429) throw e;
    });
    return { ok: true, message: 'If an account exists, we have sent a code or link.' };
  }

  @Post('auth/reset-password')
  @HttpCode(200)
  @Throttle(otpLimit)
  async reset(@Body(new ZodPipe(resetPasswordSchema)) body: z.infer<typeof resetPasswordSchema>) {
    await this.auth.resetPassword(body.identifier, body.code, body.password);
    return { ok: true };
  }

  @Get('me')
  @Auth()
  async me(@CurrentUser() user: RequestUser) {
    const [me, manage] = await Promise.all([this.auth.me(user.id), this.claims.listFor(user.id)]);
    return { ...me, manage };
  }

  @Patch('me')
  @Auth()
  async updateMe(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(updateMeSchema)) body: z.infer<typeof updateMeSchema>,
  ) {
    if (body.email) {
      const other = await this.prisma.user.findUnique({ where: { email: body.email } });
      if (other && other.id !== user.id) throw new UnauthorizedException('This email is already used');
    }
    await this.prisma.user.update({ where: { id: user.id }, data: body });
    return this.auth.me(user.id);
  }

  /** "Manage my school": a new SMS code, because the number on a school's page is public. */
  @Post('me/manage/code')
  @HttpCode(200)
  @Auth()
  @Throttle(otpLimit)
  manageCode(@CurrentUser() user: RequestUser) {
    return this.claims.sendCode(user.id);
  }

  /** Puts the person on the listing that has their number. The role changes, so the session starts again. */
  @Post('me/manage')
  @HttpCode(200)
  @Auth()
  @Throttle(otpLimit)
  async manage(
    @CurrentUser() user: RequestUser,
    @Body(
      new ZodPipe(
        z.object({
          kind: z.enum(['school', 'institution']),
          id: z.string().min(1).max(40),
          code: z
            .string()
            .regex(/^\d{6}$/)
            .optional(),
        }),
      ),
    )
    b: { kind: 'school' | 'institution'; id: string; code?: string },
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.startSession(await this.claims.claim(user.id, b.kind, b.id, b.code), req, res);
  }

  /** A parent who wants to list a school or institution with the account they already have. */
  @Post('me/owner')
  @HttpCode(200)
  @Auth()
  async becomeOwner(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(z.object({ role: z.enum(['SCHOOL_ADMIN', 'INSTITUTION_ADMIN']) })))
    body: { role: 'SCHOOL_ADMIN' | 'INSTITUTION_ADMIN' },
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.startSession(await this.auth.becomeOwner(user.id, body.role), req, res);
  }

  @Post('me/password')
  @HttpCode(200)
  @Auth()
  async changePassword(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(changePasswordSchema)) body: z.infer<typeof changePasswordSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    const { verify } = await import('@node-rs/argon2');
    if (!(await verify(u.passwordHash, body.currentPassword).catch(() => false)))
      throw new UnauthorizedException('Current password is wrong');
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await this.auth.hashPassword(body.newPassword) },
    });
    // Log out every other device; this one gets a new session.
    await this.tokens.revokeAllForUser(u.id);
    await this.startSession(u, req, res);
    return { ok: true };
  }
}
