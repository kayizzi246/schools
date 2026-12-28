import { api, ApiError } from '@/lib/api';
import type { Manageable } from './manage-button';

/** Takes on a listing with this person's number. "code": they have to type in a new SMS code first. */
export async function takeOn(l: Manageable, code?: string): Promise<'done' | 'code'> {
  try {
    await api('/me/manage', { method: 'POST', json: { kind: l.kind, id: l.id, ...(code && { code }) } });
    return 'done';
  } catch (e) {
    if (!code && e instanceof ApiError && e.status === 403) return 'code';
    throw e;
  }
}
