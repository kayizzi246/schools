import { expect, test } from '@playwright/test';
import { ensurePass, login } from './auth';

/**
 * F1: a parent finds an institution and sends an enquiry while logged in (demo learner). School pages have no
 * form any more (owner, 2026-12-11): parents use the "WhatsApp" / "Call" buttons (contact card on laptops, bottom bar on phones).
 */
test('logged-in learner sends an enquiry from an institution profile', async ({ page }) => {
  await login(page, '+256700000001');
  await ensurePass(page);

  await page.goto('/institutions');
  await page.getByTestId('result-card').first().locator('h3 a').click();
  await expect(page.locator('h1')).toBeVisible();
  await page.getByLabel('Message').fill('Do you have places for next intake?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByTestId('enquiry-success')).toBeVisible();
});

test('school profile floats WhatsApp / Call and has no message form', async ({ page }) => {
  await page.goto('/schools?district=kampala');
  await page.getByTestId('result-card').first().locator('h3 a').click();
  const contact = page.getByRole('navigation', { name: 'Contact the school' });
  await expect(contact.getByRole('link', { name: /WhatsApp|Call/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send message' })).toHaveCount(0);
});
