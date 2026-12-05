import { expect, test } from '@playwright/test';

/** F1: a parent finds a school and sends an enquiry while logged in (demo learner). */
test('logged-in learner sends an enquiry from a school profile', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel(/phone number or email/i).fill('+256700000001');
  await page.getByLabel(/^password$/i).fill('Demo1234');
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));

  await page.goto('/search?category=schools&district=kampala');
  await page.getByTestId('result-card').first().locator('h3 a').click();
  await expect(page.locator('h1')).toBeVisible();
  await page.getByLabel('Message').fill('Do you have places for next term?');
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(page.getByTestId('enquiry-success')).toBeVisible();
});
