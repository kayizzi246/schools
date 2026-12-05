import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { login } from '../e2e/auth';

const OUT = path.join(__dirname, '../../../docs/img');
const API = process.env.E2E_API_URL ?? 'http://localhost:4000';

async function shot(page: Page, url: string, name: string, opts: { phone?: boolean } = {}) {
  if (opts.phone) await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url);
  await page.waitForLoadState('load');
  await page.locator('main').first().waitFor();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  if (opts.phone) await page.setViewportSize({ width: 1280, height: 800 });
}

test('admin guide screenshots', async ({ page }) => {
  await login(page, '+256700000010');
  await shot(page, '/dashboard/admin', 'admin-overview');
  await shot(page, '/dashboard/admin/queue', 'admin-queue');
  const q = (await (await page.request.get(`${API}/admin/queue`)).json()) as {
    items?: { id: string; kind: string }[];
  };
  const first = q.items?.[0];
  if (first) await shot(page, `/dashboard/admin/queue/${first.kind}/${first.id}`, 'admin-queue-detail');
  await shot(page, '/dashboard/admin/plans', 'admin-plans');
  await shot(page, '/dashboard/admin/featured', 'admin-featured');
  await shot(page, '/dashboard/admin/payouts', 'admin-payouts');
  await shot(page, '/dashboard/admin/reports', 'admin-reports');
  await shot(page, '/dashboard/admin/users', 'admin-users');
});

test('school guide screenshots', async ({ page }) => {
  await shot(page, '/for-schools', 'school-for-schools');
  await shot(page, '/register', 'school-register');
  await login(page, '+256700000003');
  await shot(page, '/dashboard/school', 'school-overview');
  await shot(page, '/dashboard/school/profile', 'school-profile');
  await shot(page, '/dashboard/school/photos', 'school-photos');
  await shot(page, '/dashboard/school/fees', 'school-fees');
  await shot(page, '/dashboard/school/enquiries', 'school-enquiries');
  await shot(page, '/dashboard/school/enquiries', 'school-enquiries-phone', { phone: true });
  await shot(page, '/dashboard/school/plans', 'school-plans');
  await shot(page, '/dashboard/school/analytics', 'school-analytics');
});
