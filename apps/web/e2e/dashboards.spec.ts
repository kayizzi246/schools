import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/** Phase 4: every role reaches its dashboard and the key screens render with data. */
// Reuse sessions across tests and workers: /auth/login allows 10 attempts per minute per IP.
// Cached on disk (git-ignored) for 10 minutes; the refresh cookie renews the access token.
const AUTH_DIR = path.join(__dirname, '.auth');

async function login(page: Page, phone: string) {
  const file = path.join(AUTH_DIR, `${phone.replace(/\D/g, '')}.json`);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < 10 * 60_000) {
    await page
      .context()
      .addCookies(
        JSON.parse(fs.readFileSync(file, 'utf8')) as Parameters<ReturnType<Page['context']>['addCookies']>[0],
      );
    return;
  }
  await doLogin(page, phone);
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(await page.context().cookies()));
}

async function doLogin(page: Page, phone: string) {
  await page.goto('/login');
  await page.getByLabel(/phone number or email/i).fill(phone);
  await page.getByLabel(/^password$/i).fill('Demo1234');
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

test('school owner sees overview, enquiries and fees', async ({ page }) => {
  await login(page, '+256700000003');
  await page.goto('/dashboard/school');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/dashboard/school/enquiries');
  await expect(page.getByRole('heading', { name: 'Enquiries', exact: true })).toBeVisible();
  await page.goto('/dashboard/school/fees');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/fees/i);
});

test('institution owner manages programmes', async ({ page }) => {
  await login(page, '+256700000005');
  await page.goto('/dashboard/institution/programmes');
  await expect(page.getByRole('heading', { name: 'Programmes', exact: true })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('link', { name: /import from excel/i }).click();
  await expect(page.getByRole('heading', { name: 'Import programmes' })).toBeVisible();
});

test('provider sees earnings and can start a material', async ({ page }) => {
  await login(page, '+256700000007');
  await page.goto('/dashboard/provider');
  await expect(page.getByText('Available balance').first()).toBeVisible();
  await page.goto('/dashboard/provider/earnings');
  await expect(page.getByRole('heading', { name: 'Earnings & payouts' })).toBeVisible();
  await page.goto('/dashboard/provider/materials/new');
  await expect(page.getByLabel('Title')).toBeVisible();
});

test('moderator works the queue but cannot open super-admin pages', async ({ page }) => {
  await login(page, '+256700000009');
  await page.goto('/dashboard/admin/queue');
  await expect(page.getByRole('heading', { name: 'Verification queue' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Payouts' })).toHaveCount(0);
  await page.goto('/dashboard/admin/payouts');
  await expect(
    page
      .getByRole('alert')
      .or(page.getByText(/not allowed|permission|forbidden/i))
      .first(),
  ).toBeVisible();
});

test('super admin sees reports and commission settings', async ({ page }) => {
  await login(page, '+256700000010');
  await page.goto('/dashboard/admin/plans');
  await expect(page.getByLabel(/commission on paid materials/i)).toHaveValue(/\d+/);
  await page.goto('/dashboard/admin/reports');
  await expect(page.getByRole('button', { name: 'CSV' }).first()).toBeVisible();
});

test('dashboard works at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await login(page, '+256700000003');
  await page.goto('/dashboard/school/enquiries');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
