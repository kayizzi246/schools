import type { Role } from '@edu/db';
import type { Request } from 'express';

export interface RequestUser {
  id: string;
  role: Role;
}
export type AppRequest = Request & { user?: RequestUser; sessionId?: string };
