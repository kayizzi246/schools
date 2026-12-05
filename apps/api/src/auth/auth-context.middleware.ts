import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Response } from 'express';
import type { AppRequest } from '../common/request-user';
import { TokenService } from './token.service';

/** Reads the access-token cookie (or Bearer header) on every request and sets req.user. Never rejects. */
@Injectable()
export class AuthContextMiddleware implements NestMiddleware {
  constructor(private readonly tokens: TokenService) {}

  use(req: AppRequest, _res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    const token =
      (req.cookies?.access_token as string | undefined) ??
      (header?.startsWith('Bearer ') ? header.slice(7) : undefined);
    if (token) {
      const user = this.tokens.verifyAccess(token);
      if (user) req.user = user;
    }
    next();
  }
}
