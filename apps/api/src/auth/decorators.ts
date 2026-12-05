import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth } from '@nestjs/swagger';
import type { Role } from '@edu/db';
import type { AppRequest, RequestUser } from '../common/request-user';
import { RolesGuard } from './roles.guard';

export const ROLES_KEY = 'roles';

/** Require a logged-in user, optionally with one of the given roles. */
export const Auth = (...roles: Role[]) =>
  applyDecorators(SetMetadata(ROLES_KEY, roles), UseGuards(RolesGuard), ApiCookieAuth('access_token'));

/** The logged-in user (or undefined on public routes). */
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): RequestUser | undefined => {
    return ctx.switchToHttp().getRequest<AppRequest>().user;
  },
);
