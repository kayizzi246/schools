import fs from 'node:fs';
import path from 'node:path';
import { test, type Page } from '@playwright/test';

/**
 * Log in a demo account (password Demo1234) and share its cookies across tests and workers. /auth/login allows
 * 10 attempts per minute per IP, so: reuse the cached session if the API still accepts it, else log in again (waiting out a 429). Cache files are git-ignored and written atomically, so parallel
 * workers never read a half-written file. The login form itself is tested in auth.spec.ts.
 */
const DIR = path.join(__dirname, '.auth');
const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
type Cookies = Parameters<ReturnType<Page['context']>['addCookies']>[0];

function cached(file: string): Cookies | null {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Cookies;
  } catch {
    return null; // missing or unreadable: log in again
  }
}

async function save(page: Page, file: string) {
  fs.mkdirSync(DIR, { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(await page.context().cookies()));
  fs.renameSync(tmp, file);
}

export async function login(page: Page, phone: string) {
  const file = path.join(DIR, `${phone.replace(/\D/g, '')}.json`);
  const cookies = cached(file);
  if (cookies) {
    await page.context().addCookies(cookies);
    if ((await page.request.get(`${API}/me`)).ok()) return;
    await page.context().clearCookies();
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await page.request.post(`${API}/auth/login`, {
      data: { identifier: phone, password: 'Demo1234' },
    });
    if (res.ok()) return save(page, file);
    if (res.status() !== 429)
      throw new Error(`Login failed for ${phone}: ${res.status()} ${await res.text()}`);
    test.info().setTimeout(test.info().timeout + 70_000);
    await page.waitForTimeout((Number(res.headers()['retry-after'] ?? 20) + 1) * 1000);
  }
  throw new Error(`Login for ${phone} kept hitting the rate limit`);
}

/**
 * Make sure the logged-in parent has a pass (profiles and Compare need one). Buys a day pass through the mock
 * Pesapal checkout (PESAPAL_ENV=mock) when there is none.
 */
export async function ensurePass(page: Page) {
  const me = await page.request.get(`${API}/access/me`);
  if (me.ok() && ((await me.json()) as { unlocked: boolean }).unlocked) return;
  const buy = await page.request.post(`${API}/access/buy`, { data: { plan: 'DAY' } });
  if (!buy.ok()) throw new Error(`Could not buy a pass: ${buy.status()} ${await buy.text()}`);
  const { redirectUrl } = (await buy.json()) as { redirectUrl: string };
  const tracking = new URL(redirectUrl).searchParams.get('tracking');
  test.skip(!tracking, 'Needs PESAPAL_ENV=mock');
  const paid = await page.request.post(`${API}/payments/mock/${tracking}`, { data: { result: 'COMPLETED' } });
  if (!paid.ok()) throw new Error(`Mock payment failed: ${paid.status()}`);
}
