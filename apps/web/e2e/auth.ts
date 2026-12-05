import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';

/**
 * Log in a demo account (password Demo1234), reusing its cookies for 10 minutes across tests and workers:
 * /auth/login allows 10 attempts per minute per IP. Cache files are git-ignored and written atomically, so
 * parallel workers never read a half-written file.
 */
const DIR = path.join(__dirname, '.auth');
type Cookies = Parameters<ReturnType<Page['context']>['addCookies']>[0];

function cached(file: string): Cookies | null {
  try {
    if (Date.now() - fs.statSync(file).mtimeMs > 10 * 60_000) return null;
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Cookies;
  } catch {
    return null; // missing or unreadable: log in again
  }
}

export async function login(page: Page, phone: string) {
  const file = path.join(DIR, `${phone.replace(/\D/g, '')}.json`);
  const cookies = cached(file);
  if (cookies) {
    await page.context().addCookies(cookies);
    return;
  }
  await page.goto('/login');
  await page.getByLabel(/phone number or email/i).fill(phone);
  await page.getByLabel(/^password$/i).fill('Demo1234');
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  fs.mkdirSync(DIR, { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(await page.context().cookies()));
  fs.renameSync(tmp, file);
}
