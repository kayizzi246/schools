import { env } from '../config/env';
import type { PrismaService } from '../prisma/prisma.service';
import type { SettingsService } from '../settings/settings.service';
import { AccessService } from './access.service';

/** ACCESS_PASS_REQUIRED=false (owner 2026-12-11): profiles and Compare open for everyone, no 402. */
describe('AccessService with the pass switched off', () => {
  const was = env.ACCESS_PASS_REQUIRED;
  const prisma = { accessPass: { findFirst: jest.fn().mockResolvedValue(null) } };
  const svc = new AccessService(prisma as unknown as PrismaService, {} as SettingsService);
  afterAll(() => {
    (env as { ACCESS_PASS_REQUIRED: boolean }).ACCESS_PASS_REQUIRED = was;
  });

  it('locks profiles for visitors without a pass when it is on', async () => {
    (env as { ACCESS_PASS_REQUIRED: boolean }).ACCESS_PASS_REQUIRED = true;
    expect(await svc.canView(undefined)).toBe(false);
    await expect(svc.assertCanView(undefined, { kind: 'compare', name: 'Compare' })).rejects.toThrow();
  });

  it('opens everything when it is off', async () => {
    (env as { ACCESS_PASS_REQUIRED: boolean }).ACCESS_PASS_REQUIRED = false;
    expect(await svc.canView(undefined)).toBe(true);
    await expect(svc.assertCanView(undefined, { kind: 'compare', name: 'Compare' })).resolves.toBeUndefined();
  });
});
