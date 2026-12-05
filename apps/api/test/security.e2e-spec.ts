import { INestApplication } from '@nestjs/common';
import net from 'node:net';
import request from 'supertest';
import { ScanService } from '../src/storage/scan.service';
import { createTestApp, FakeSms, loginAs } from './helpers';

/** Phase 6: CSRF origin check, virus-scan protocol, cache headers, security headers. */
describe('Security (e2e)', () => {
  let app: INestApplication;
  let sms: FakeSms;
  const LEARNER = '+256700000001';

  beforeAll(async () => {
    ({ app, sms } = await createTestApp());
  });
  afterAll(() => app.close());

  it('blocks state-changing requests with our cookies from another origin', async () => {
    const agent = await loginAs(app, sms, LEARNER);
    const school = await request(app.getHttpServer()).get('/search?category=schools').expect(200);
    const id = school.body.results[0].id as string;
    await agent
      .post('/shortlist/toggle')
      .set('Origin', 'https://evil.example')
      .send({ targetType: 'SCHOOL', targetId: id })
      .expect(403);
    await agent
      .post('/shortlist/toggle')
      .set('Referer', 'https://evil.example/page')
      .send({ targetType: 'SCHOOL', targetId: id })
      .expect(403);
    const ok = await agent
      .post('/shortlist/toggle')
      .set('Origin', 'http://localhost:3001')
      .send({ targetType: 'SCHOOL', targetId: id });
    expect(ok.status).toBeLessThan(400);
    // Reads and requests without cookies are not affected.
    await request(app.getHttpServer()).get('/lists').set('Origin', 'https://evil.example').expect(200);
    await request(app.getHttpServer())
      .post('/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ identifier: LEARNER, password: 'wrong-password' })
      .expect((r) => expect(r.status).not.toBe(403));
    // Pesapal IPN is exempt.
    await request(app.getHttpServer()).get('/payments/ipn?OrderTrackingId=unknown').expect(200);
  });

  it('sends security and cache headers', async () => {
    const lists = await request(app.getHttpServer()).get('/lists').expect(200);
    expect(lists.headers['cache-control']).toContain('s-maxage=300');
    expect(lists.headers['x-content-type-options']).toBe('nosniff');
    expect(lists.headers['strict-transport-security']).toBeDefined();
    const search = await request(app.getHttpServer()).get('/search?category=schools').expect(200);
    expect(search.headers['cache-control'] ?? '').not.toContain('public');
  });

  it('speaks the clamd INSTREAM protocol and recognises infected files', async () => {
    // A tiny fake clamd: reads chunks until the zero-length terminator, flags the EICAR marker.
    const server = net.createServer((sock) => {
      let buf = Buffer.alloc(0);
      sock.on('data', (d) => {
        buf = Buffer.concat([buf, d]);
        const header = 'zINSTREAM\0';
        if (buf.length < header.length + 4) return;
        let i = header.length;
        const body: Buffer[] = [];
        while (i + 4 <= buf.length) {
          const len = buf.readUInt32BE(i);
          if (len === 0) {
            const content = Buffer.concat(body).toString();
            sock.end(
              content.includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')
                ? 'stream: Eicar-Signature FOUND\0'
                : 'stream: OK\0',
            );
            return;
          }
          if (i + 4 + len > buf.length) return;
          body.push(buf.subarray(i + 4, i + 4 + len));
          i += 4 + len;
        }
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as net.AddressInfo).port;
    const { env } = await import('../src/config/env');
    const prev = { host: env.CLAMAV_HOST, port: env.CLAMAV_PORT };
    Object.assign(env, { CLAMAV_HOST: '127.0.0.1', CLAMAV_PORT: port });
    try {
      const scan = app.get(ScanService);
      expect(await scan.scanBuffer(Buffer.alloc(200_000, 'a'))).toBe('OK');
      expect(
        await scan.scanBuffer(
          Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'),
        ),
      ).toContain('FOUND');
    } finally {
      Object.assign(env, { CLAMAV_HOST: prev.host, CLAMAV_PORT: prev.port });
      server.close();
    }
  });
});
