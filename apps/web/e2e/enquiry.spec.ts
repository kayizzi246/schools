import { expect, test } from '@playwright/test';
import { ensurePass, login } from './auth';

/** F1: a parent finds a school and sends an enquiry while logged in (demo learner). */
test('logged-in learner sends an enquiry from a school profile', async ({ page }) => {
  await login(page, '+256700000001');
  await ensurePass(page);

  await page.goto('/schools?district=kampala');
  await page.getByTestId('result-card').first().locator('h3 a').click();
  await expect(page.locator('h1')).toBeVisible();
  await page.getByLabel('Message').fill('Do you have places for next term?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByTestId('enquiry-success')).toBeVisible();
});
