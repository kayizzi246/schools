import { expect, test } from '@playwright/test';
import { login } from './auth';

test('a free school sees the plans first after a login, once, and can go on without', async ({
  page,
}, info) => {
  await login(page, '+256700000003');
  // The demo school pays for a plan; here it does not.
  await page.route('**/manage/school/overview', async (r) => {
    const res = await r.fetch();
    const json = (await res.json()) as { listing: object };
    await r.fulfill({
      response: res,
      json: {
        ...json,
        listing: { ...json.listing, planCode: 'FREE' },
        subscription: null,
        waitingPlan: null,
      },
    });
  });
  await page.goto('/dashboard/school');
  await expect(page).toHaveURL(/\/dashboard\/school\/plans\?first=1/);
  await expect(page.getByRole('heading', { name: 'Choose your plan' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Choose / }).first()).toBeVisible();
  // Everything on every card: ticked, or crossed when the plan does not have it.
  const row = (plan: string, text: string) =>
    page.getByRole('region', { name: plan, exact: true }).getByRole('listitem').filter({ hasText: text });
  for (const plan of ['Basic', 'Standard', 'Premium'])
    await expect(page.getByRole('region', { name: plan, exact: true }).getByRole('listitem')).toHaveCount(11);
  await expect(row('Basic', 'Online application')).toContainText('Not included');
  await expect(row('Standard', 'Online application')).not.toContainText('Not included');
  await expect(row('Standard', 'Video')).toContainText('Not included');
  await expect(row('Premium', 'Not included')).toHaveCount(0);
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath('plans-first.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'Start free' }).click();
  await expect(page).toHaveURL(/\/dashboard\/school$/);
  await expect(page.getByRole('link', { name: /Messages/ }).first()).toBeVisible();
  // Not again on the same login.
  await page.reload();
  await expect(page.getByRole('link', { name: /Messages/ }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\/school$/);
  // After the next login it is there again; "Continue without a plan" does the same.
  await page.evaluate(() => localStorage.removeItem('plans-seen'));
  await page.goto('/dashboard/school');
  await page.getByRole('link', { name: 'Continue without a plan' }).click();
  await expect(page).toHaveURL(/\/dashboard\/school$/);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
