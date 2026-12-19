import { hash } from '@node-rs/argon2';
import { env } from '../config/env';
import type { NotificationService } from '../notifications/notification.service';
import type { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import type { OtpService } from './otp.service';

/** SMS switched off (SMS_ENABLED=false, owner 2026-12-11): no codes anywhere, passwords keep accounts safe. */
describe('AuthService without SMS', () => {
  const was = env.SMS_ENABLED;
  beforeAll(() => {
    (env as { SMS_ENABLED: boolean }).SMS_ENABLED = false;
  });
  afterAll(() => {
    (env as { SMS_ENABLED: boolean }).SMS_ENABLED = was;
  });

  function setup(existing: Record<string, unknown> | null = null) {
    const created: Record<string, unknown>[] = [];
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(existing),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const u = { id: 'u1', status: 'ACTIVE', failedLoginCount: 0, lockedUntil: null, ...data };
          created.push(u);
          return u;
        }),
        update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({ ...existing, ...data })),
        updateMany: jest.fn(),
      },
      knownDevice: { upsert: jest.fn(), findUnique: jest.fn().mockResolvedValue(null) },
      membership: { count: jest.fn().mockResolvedValue(0) },
      providerProfile: { upsert: jest.fn() },
    };
    const otp = { create: jest.fn(), verify: jest.fn() };
    const notify = { send: jest.fn() };
    const auth = new AuthService(
      prisma as unknown as PrismaService,
      otp as unknown as OtpService,
      notify as unknown as NotificationService,
    );
    return { auth, prisma, otp, created };
  }

  it('sign-up confirms the phone at once and sends no code', async () => {
    const { auth, otp } = setup();
    const out = await auth.register({
      name: 'Sarah',
      phone: '+256772000111',
      password: 'Secret123',
      role: 'LEARNER',
    });
    expect(out.user).toBeDefined();
    expect(out.user?.isPhoneVerified).toBe(true);
    expect(otp.create).not.toHaveBeenCalled();
  });

  it('refuses SMS code requests', async () => {
    const { auth } = setup();
    await expect(auth.sendOtp('+256772000111', 'LOGIN')).rejects.toThrow(/switched off/);
    await expect(auth.startPhoneSignIn('+256772000111')).rejects.toThrow(/switched off/);
  });

  it('pass pop-up: a new number gets a parent account with the chosen password', async () => {
    const { auth, created } = setup();
    const r = await auth.phonePasswordSignIn('+256772000111', 'Secret123', 'device');
    expect(r.created).toBe(true);
    expect(created[0]).toMatchObject({ role: 'LEARNER', isPhoneVerified: true });
    await expect(setup().auth.phonePasswordSignIn('+256772000111', 'short', 'd')).rejects.toThrow(
      /Choose a password/,
    );
  });

  it('pass pop-up: a known number (any role) needs its own password', async () => {
    const admin = {
      id: 'a1',
      phone: '+256700000001',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      isPhoneVerified: true,
      failedLoginCount: 0,
      lockedUntil: null,
      passwordHash: await hash('Right1234'),
    };
    const { auth } = setup(admin);
    await expect(auth.phonePasswordSignIn(admin.phone, 'Wrong1234', 'd')).rejects.toThrow(/Wrong/);
    const ok = await auth.phonePasswordSignIn(admin.phone, 'Right1234', 'd');
    expect(ok).toMatchObject({ created: false });
    expect(ok.user.id).toBe('a1');
  });
});
