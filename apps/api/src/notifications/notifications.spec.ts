import { EgoSmsProvider } from './providers';
import { TEMPLATES } from './templates';

describe('SMS policy', () => {
  it('only OTP, enquiry received/reply, subscription expiring and staff invite send SMS', () => {
    const withSms = Object.entries(TEMPLATES)
      .filter(([, t]) => 'sms' in t)
      .map(([k]) => k)
      .sort();
    expect(withSms).toEqual([
      'enquiry_received',
      'enquiry_reply',
      'otp',
      'staff_invited',
      'subscription_expiring',
    ]);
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
