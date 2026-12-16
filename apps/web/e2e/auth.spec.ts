import { expect, test } from '@playwright/test';

/** The real login form (other specs log in through the API to stay under the 10/min login limit). */
test('login form signs a user in and returns them to the page they came from', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one form login per run is enough');
  await page.goto('/login?next=%2Fdashboard');
  await page.getByLabel(/^phone number\*?$/i).fill('+256700000004');
  await page.getByLabel(/^password\*?$/i).fill('Demo1234');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.waitForURL(/\/dashboard/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('wrong password shows an error and stays on the login page', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one form login per run is enough');
  await page.goto('/login');
  await page.getByLabel(/^phone number\*?$/i).fill('+256700000004');
  await page.getByLabel(/^password\*?$/i).fill('wrong-password');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: /./ }).last()).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('sign up: an empty form shows what is missing, and the log-in link keeps the way back', async ({
  page,
}) => {
  await page.goto('/register?next=%2Fschools');
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
  await expect(page.getByLabel(/^phone number\*?$/i)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel(/^password\*?$/i)).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('link', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fschools/);
  await page.getByRole('button', { name: /email/i }).click();
  await expect(page.getByLabel(/^email\*?$/i)).toBeVisible();
});
