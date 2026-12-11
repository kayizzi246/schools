import { expect, test } from '@playwright/test';
import { login } from './auth';

/** Phase 4: every role reaches its dashboard and the key screens render with data. */
test('school owner sees overview, enquiries and fees', async ({ page }) => {
  await login(page, '+256700000003');
  await page.goto('/dashboard/school');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/dashboard/school/enquiries');
  await expect(page.getByRole('heading', { name: 'Leads', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /reply on whatsapp/i }).first()).toBeVisible();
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
