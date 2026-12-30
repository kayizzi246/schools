import { routeChannels } from './notification.service';
import { env } from '../config/env';
import { smsCanWork } from '../config/env';
import { CloudWhatsAppProvider, EgoSmsProvider, emailReady, whatsappReady } from './providers';
import { TEMPLATES } from './templates';

describe('SMS policy', () => {
  it('only the messages that are worth the money are sent by SMS', () => {
    const withSms = Object.entries(TEMPLATES)
      .filter(([, t]) => 'sms' in t)
      .map(([k]) => k)
      .sort();
    expect(withSms).toEqual([
      'application_received',
      'claim_call', // to the super admins, 20 a day at most
      'enquiry_received',
      'enquiry_reply',
      'otp',
      'receipt',
      'staff_invited',
      'subscription_expiring',
    ]);
  });
});

describe('server without email and WhatsApp settings (owner, 2026-12-17: SMS only)', () => {
  const was = { ...env };
  afterEach(() => void Object.assign(env, was));

  it('counts them as off in production, so alerts go by SMS and not into a log', () => {
    Object.assign(env, { NODE_ENV: 'production', WHATSAPP_PROVIDER: 'console', SMTP_HOST: 'localhost' });
    expect(whatsappReady()).toBe(false);
    expect(emailReady()).toBe(false);
    expect(
      routeChannels(['sms', 'email', 'inApp'], { team: true, hasWhatsApp: true, ready: whatsappReady() }),
    ).toContain('sms');
    env.SMTP_HOST = 'smtp-relay.brevo.com';
    expect(emailReady()).toBe(true);
  });
});

describe('smsCanWork', () => {
  const on = {
    SMS_ENABLED: true,
    SMS_PROVIDER: 'egosms' as const,
    EGOSMS_USERNAME: 'u',
    EGOSMS_PASSWORD: 'p',
  };
  it('needs a username and a password for EgoSMS', () => {
    expect(smsCanWork(on)).toBe(true);
    expect(smsCanWork({ ...on, EGOSMS_USERNAME: '' })).toBe(false);
    expect(smsCanWork({ ...on, EGOSMS_PASSWORD: '' })).toBe(false);
    expect(smsCanWork({ ...on, SMS_ENABLED: false })).toBe(false);
    expect(smsCanWork({ ...on, SMS_PROVIDER: 'console', EGOSMS_USERNAME: '' })).toBe(true);
  });
});

describe('EgoSmsProvider', () => {
  const mk = (body: unknown, status = 200) =>
    jest.fn().mockResolvedValue({ status, json: async () => body }) as unknown as typeof fetch;

  it('sends the documented JSON body without "+"', async () => {
    const f = mk({ Status: 'OK', Cost: 35, MsgFollowUpUniqueCode: 'abc' });
    const r = await new EgoSmsProvider(f).send('+256772123456', 'Hi');
    expect(r).toMatchObject({ ok: true, costUGX: 35 });
    const body = JSON.parse((f as jest.Mock).mock.calls[0][1].body);
    expect(body.method).toBe('SendSms');
    expect(body.msgdata[0].number).toBe('256772123456');
  });

  it('treats Status=Failed as a non-retryable error even with HTTP 200', async () => {
    const r = await new EgoSmsProvider(mk({ Status: 'Failed', Message: 'Wrong Username or Password.' })).send(
      '+256772123456',
      'Hi',
    );
    expect(r).toMatchObject({ ok: false, retryable: false, error: 'Wrong Username or Password.' });
  });

  it('retries on 5xx and network errors', async () => {
    expect((await new EgoSmsProvider(mk({}, 502)).send('+256772123456', 'x')).retryable).toBe(true);
    const boom = jest.fn().mockRejectedValue(new Error('ECONNRESET')) as unknown as typeof fetch;
    expect((await new EgoSmsProvider(boom).send('+256772123456', 'x')).retryable).toBe(true);
  });
});

describe('WhatsApp for school and institution teams', () => {
  it('every notice a school team gets has a WhatsApp version', () => {
    const withWa = Object.entries(TEMPLATES)
      .filter(([, t]) => 'whatsapp' in t)
      .map(([k]) => k)
      .sort();
    expect(withWa).toEqual([
      'application_received',
      'bursary_approved',
      'bursary_rejected',
      'change_reviewed',
      'enquiry_received',
      'listing_approved',
      'listing_rejected',
      'receipt',
      'staff_invited',
      'subscription_expired',
      'subscription_expiring',
    ]);
  });

  it('the lead alert carries parent name, phone, class and message, and links to the conversation', () => {
    const m = TEMPLATES.enquiry_received.whatsapp({
      parentName: 'Sarah N.',
      parentPhone: '+256772000111',
      classLabel: null,
      message: 'Is there\nspace in P1?',
      link: '/dashboard/school/enquiries/e1',
    });
    expect(m).toMatchObject({
      template: 'lead_alert',
      params: ['Sarah N.', '+256772000111', 'Not given', 'Is there\nspace in P1?'],
      button: '/dashboard/school/enquiries/e1',
    });
  });

  it('team members: email and SMS become WhatsApp, in-app stays', () => {
    const team = { team: true, hasWhatsApp: true, ready: true };
    expect(routeChannels(['sms', 'email', 'inApp'], team)).toEqual(['inApp', 'whatsapp']);
    expect(routeChannels(['email', 'inApp'], team)).toEqual(['inApp', 'whatsapp']);
    expect(routeChannels(['inApp'], team)).toEqual(['inApp']);
  });

  it('parents, OTPs and servers without WhatsApp keep the old channels', () => {
    expect(routeChannels(['sms', 'email', 'inApp'], { team: false, hasWhatsApp: true, ready: true })).toEqual(
      ['sms', 'email', 'inApp'],
    );
    expect(routeChannels(['sms'], { team: true, hasWhatsApp: false, ready: true })).toEqual(['sms']);
    expect(routeChannels(['email', 'inApp'], { team: true, hasWhatsApp: true, ready: false })).toEqual([
      'email',
      'inApp',
    ]);
    expect(routeChannels(['whatsapp'], { team: false, hasWhatsApp: true, ready: false })).toEqual([]);
  });
});

describe('CloudWhatsAppProvider', () => {
  const mk = (body: unknown, status = 200) =>
    jest
      .fn()
      .mockResolvedValue({ ok: status < 300, status, json: async () => body }) as unknown as typeof fetch;
  const msg = { template: 'lead_alert', params: ['A\nB', 'x'], button: '/dashboard/x', preview: '' };

  it('sends an approved template with body values and the button link, number without "+"', async () => {
    const f = mk({ messages: [{ id: 'wamid.1' }] });
    expect(await new CloudWhatsAppProvider(f).send('+256772123456', msg)).toMatchObject({ ok: true });
    const body = JSON.parse((f as jest.Mock).mock.calls[0][1].body);
    expect(body).toMatchObject({ messaging_product: 'whatsapp', to: '256772123456', type: 'template' });
    expect(body.template.name).toBe('lead_alert');
    expect(body.template.components[0].parameters[0].text).toBe('A B');
    expect(body.template.components[1]).toMatchObject({ type: 'button', sub_type: 'url', index: '0' });
    expect(body.template.components[1].parameters[0].text).toBe('dashboard/x');
  });

  it('4xx is final (SMS fallback), 429 / 5xx / network retry', async () => {
    const bad = await new CloudWhatsAppProvider(
      mk({ error: { message: 'Recipient not on WhatsApp' } }, 400),
    ).send('+256772123456', msg);
    expect(bad).toMatchObject({ ok: false, retryable: false, error: 'Recipient not on WhatsApp' });
    expect((await new CloudWhatsAppProvider(mk({}, 429)).send('+256772123456', msg)).retryable).toBe(true);
    expect((await new CloudWhatsAppProvider(mk({}, 503)).send('+256772123456', msg)).retryable).toBe(true);
    const boom = jest.fn().mockRejectedValue(new Error('ETIMEDOUT')) as unknown as typeof fetch;
    expect((await new CloudWhatsAppProvider(boom).send('+256772123456', msg)).retryable).toBe(true);
  });
});
