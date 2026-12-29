import { expect, test } from '@playwright/test';
import { login } from './auth';

/** Dashboard → Marketing: the cost before anything is sent (sending itself is tested in the API). */
test('the super admin sees what an SMS to the schools costs, and who may get it', async ({ page }) => {
  await login(page, '+256700000010');
  await page.goto('/dashboard/admin/marketing');
  await expect(page.getByRole('heading', { level: 1, name: 'Marketing' })).toBeVisible();
  const look = page.getByRole('group', { name: 'How it looks' });
  await expect(look).toContainText('Hilltop Primary School is on SchoolsPortal UG');
  await expect(look).toContainText('Stop:');
  await page.getByRole('button', { name: /^Offer: Premium/ }).click();
  await expect(look).toContainText('100,000/= a term');
  await expect(page.getByText(/signs = 1 SMS for each school/)).toBeVisible();
  // An emoji makes it dearer, and the page says so.
  await page.getByLabel('Your words').fill('Hello {school} 🎉 look at your page');
  await expect(page.getByText(/An emoji or special sign/)).toBeVisible();
  await expect(page.getByText('Everybody in this group')).toBeVisible();
  // One SMS again: ten thousand schools at the price of the SMS company.
  await page.getByRole('button', { name: /^Check your page/ }).click();
  await page.getByLabel('What would it cost for this many schools?').fill('10000');
  await expect(page.getByText('for 10,000 SMS at')).toBeVisible();
  // Nothing can be sent to people who did not agree.
  await expect(page.getByRole('button', { name: /^Send to/ })).toHaveCount(0);
});

test('only the super admin; a wrong stop link says so; the short link opens the sign-up', async ({
  page,
}) => {
  await page.goto('/s/not-real');
  await expect(page.getByRole('heading', { name: 'This link is not right' })).toBeVisible();
  await page.goto('/join');
  await expect(page).toHaveURL(/\/register\?type=SCHOOL_ADMIN/);
  await login(page, '+256700000003');
  await page.goto('/dashboard/admin/marketing');
  await expect(page).not.toHaveURL(/marketing/);
});
