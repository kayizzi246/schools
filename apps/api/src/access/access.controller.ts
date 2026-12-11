import { Body, Controller, Get, Header, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { loginCodeRequestSchema, loginCodeSchema, maskPhone, phoneSchema } from '@edu/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { AuthService } from '../auth/auth.service';
import { Auth, CurrentUser } from '../auth/decorators';
import { TokenService } from '../auth/token.service';
import type { AppRequest, RequestUser } from '../common/request-user';
import { ZodPipe } from '../common/zod.pipe';
import { throttleFactor } from '../config/env';
import { PaymentsService } from '../payments/payments.service';
import { AccessService } from './access.service';

const T = throttleFactor(1000);
const otpLimit = { default: { limit: 5 * T, ttl: 60_000 } };
const buySchema = z.object({ plan: z.enum(['DAY', 'WEEK', 'MONTH']) });
const phonePasswordSchema = z.object({ phone: phoneSchema, password: z.string().min(1).max(100) });

/** The pass pop-up: phone → SMS code → choose a pass → Pesapal, and the small "My pass" view. */
@ApiTags('access')
@Controller('access')
export class AccessController {
  constructor(
    private readonly access: AccessService,
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
    private readonly payments: PaymentsService,
  ) {}

  @Get('plans')
  @Header('Cache-Control', 'public, max-age=60, s-maxage=60')
  @SkipThrottle()
  plans() {
    return this.access.plans();
  }

  @Post('phone')
  @HttpCode(200)
  @Throttle(otpLimit)
  async phone(@Body(new ZodPipe(loginCodeRequestSchema)) b: z.infer<typeof loginCodeRequestSchema>) {
    await this.auth.startPhoneSignIn(b.phone);
    return { ok: true, phone: b.phone, masked: maskPhone(b.phone) };
  }

  @Post('phone/verify')
  @HttpCode(200)
  @Throttle(otpLimit)
  async verify(
    @Body(new ZodPipe(loginCodeSchema)) b: z.infer<typeof loginCodeSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    const user = await this.auth.finishPhoneSignIn(b.phone, b.code, did);
    const { token } = await this.tokens.issueRefresh(user.id, undefined, req.headers['user-agent']);
    this.tokens.setAuthCookies(res, this.tokens.signAccess(user), token);
    return {
      user: { id: user.id, name: user.name, role: user.role, phone: user.phone },
      pass: await this.access.mine({ id: user.id, role: user.role }),
    };
  }

  /** Without SMS (testing): phone + password. New numbers get a parent account with that password. */
  @Post('phone/password')
  @HttpCode(200)
  @Throttle(otpLimit)
  async phonePassword(
    @Body(new ZodPipe(phonePasswordSchema)) b: z.infer<typeof phonePasswordSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const did = this.tokens.ensureDeviceCookie(req.cookies?.did, res);
    const { user, created } = await this.auth.phonePasswordSignIn(b.phone, b.password, did);
    const { token } = await this.tokens.issueRefresh(user.id, undefined, req.headers['user-agent']);
    this.tokens.setAuthCookies(res, this.tokens.signAccess(user), token);
    return {
      created,
      user: { id: user.id, name: user.name, role: user.role, phone: user.phone },
      pass: await this.access.mine({ id: user.id, role: user.role }),
    };
  }

  @Get('me')
  @Auth()
  me(@CurrentUser() user: RequestUser) {
    return this.access.mine(user);
  }

  @Post('buy')
  @Auth()
  buy(@CurrentUser() user: RequestUser, @Body(new ZodPipe(buySchema)) b: z.infer<typeof buySchema>) {
    return this.payments.buyPass(user, b.plan);
  }
}
