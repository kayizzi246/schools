import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  forgotPasswordSchema,
  loginSchema,
  maskPhone,
  phoneSchema,
  registerSchema,
  resetPasswordSchema,
  verifyPhoneSchema,
} from '@edu/shared';
import type { User } from '@edu/db';
import type { Response } from 'express';
import { z } from 'zod';
import { ZodPipe } from '../common/zod.pipe';
import { env } from '../config/env';
import type { AppRequest, RequestUser } from '../common/request-user';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { Auth, CurrentUser } from './decorators';
import { TokenService } from './token.service';

const T = env.NODE_ENV === 'test' ? 1000 : 1;
const strict = { default: { limit: 10 * T, ttl: 60_000 } };
const otpLimit = { default: { limit: 5 * T, ttl: 60_000 } };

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
    this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    return this.auth.register(body);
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
        z.object({ phone: phoneSchema, purpose: z.enum(['VERIFY_PHONE', 'NEW_DEVICE', 'RESET_PASSWORD']) }),
      ),
    )
    body: {
      phone: string;
      purpose: 'VERIFY_PHONE' | 'NEW_DEVICE' | 'RESET_PASSWORD';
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
  me(@CurrentUser() user: RequestUser) {
    return this.auth.me(user.id);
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

  @Post('me/password')
  @HttpCode(200)
  @Auth()
  async changePassword(
    @CurrentUser() user: RequestUser,
    @Body(new ZodPipe(changePasswordSchema)) body: z.infer<typeof changePasswordSchema>,
  ) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    const { verify } = await import('@node-rs/argon2');
    if (!(await verify(u.passwordHash, body.currentPassword).catch(() => false)))
      throw new UnauthorizedException('Current password is wrong');
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await this.auth.hashPassword(body.newPassword) },
    });
    return { ok: true };
  }
}
