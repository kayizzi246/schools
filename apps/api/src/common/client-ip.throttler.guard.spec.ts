import type { Request } from 'express';
import { env } from '../config/env';
import { clientKey } from './client-ip.throttler.guard';

const req = (headers: Record<string, string>, ip = '10.0.0.5') => ({ headers, ip }) as unknown as Request;

/** Rate limits count per visitor, not per proxy or per web container (security audit 2026-12-18). */
describe('clientKey', () => {
  const was = env.REVALIDATE_SECRET;
  beforeAll(() => {
    (env as { REVALIDATE_SECRET: string }).REVALIDATE_SECRET = 'internal-secret';
  });
  afterAll(() => {
    (env as { REVALIDATE_SECRET: string }).REVALIDATE_SECRET = was;
  });

  it("uses Cloudflare's visitor IP, not the proxy's", () => {
    expect(clientKey(req({ 'cf-connecting-ip': '41.210.1.2' }))).toBe('41.210.1.2');
    expect(clientKey(req({}))).toBe('10.0.0.5');
  });

  it("counts the web server's calls per visitor when the internal key is right", () => {
    expect(
      clientKey(
        req({ 'x-internal-key': 'internal-secret', 'x-client-ip': '41.210.1.2', 'cf-connecting-ip': 'x' }),
      ),
    ).toBe('web:41.210.1.2');
    expect(clientKey(req({ 'x-internal-key': 'internal-secret' }))).toBe('web:server');
  });

  it('ignores x-client-ip without the right key (cannot pick someone else’s bucket)', () => {
    expect(clientKey(req({ 'x-internal-key': 'wrong', 'x-client-ip': '1.1.1.1' }))).toBe('10.0.0.5');
    expect(clientKey(req({ 'x-client-ip': '1.1.1.1', 'cf-connecting-ip': '41.210.1.2' }))).toBe('41.210.1.2');
  });
});
