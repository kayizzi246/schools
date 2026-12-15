import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { NotificationService } from '../src/notifications/notification.service';
import { PrismaService } from '../src/prisma/prisma.service';
import type { SmsProvider, WhatsAppMessage, WhatsAppProvider } from '../src/notifications/providers';

export class FakeSms implements SmsProvider {
  sent: { to: string; message: string }[] = [];
  async send(to: string, message: string) {
    this.sent.push({ to, message });
    return { ok: true };
  }
  lastCode(to?: string) {
    const msg = [...this.sent].reverse().find((m) => !to || m.to === to);
    return msg?.message.match(/\b(\d{6})\b/)?.[1];
  }
}

/** Keeps WhatsApp alerts; `down = true` makes every delivery fail for good, so the SMS fallback runs. */
export class FakeWhatsApp implements WhatsAppProvider {
  sent: (WhatsAppMessage & { to: string })[] = [];
  down = false;
  async send(to: string, message: WhatsAppMessage) {
    if (this.down) return { ok: false, retryable: false, error: 'number not on WhatsApp' };
    this.sent.push({ to, ...message });
    return { ok: true };
  }
}

export async function createTestApp() {
  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = configureApp(mod.createNestApplication());
  await app.init();
  const sms = new FakeSms();
  const notifications = app.get(NotificationService);
  notifications.sms = sms;
  const whatsapp = new FakeWhatsApp();
  notifications.whatsapp = whatsapp;
  notifications.email = { send: async () => ({ ok: true }) };
  return { app, sms, whatsapp };
}

export const randomPhone = () => `+25670${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;

/** Log in a seeded demo user (password Demo1234) and return a supertest agent with cookies. */
export async function loginAs(app: INestApplication, sms: FakeSms, phone: string) {
  // Demo users are logged in on a "new device" by many suites; clear their earlier codes so the per-phone send limit (tested in auth.e2e) does not trip.
  await app.get(PrismaService).otpCode.deleteMany({ where: { phone } });
  const agent = request.agent(app.getHttpServer());
  const res = await agent.post('/auth/login').send({ identifier: phone, password: 'Demo1234' }).expect(200);
  if (res.body.next === 'verify_device') {
    await agent
      .post('/auth/verify-device')
      .send({ phone, code: sms.lastCode(phone) })
      .expect(200);
  }
  return agent;
}
