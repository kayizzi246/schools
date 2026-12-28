import { expect, test, type Page } from '@playwright/test';
import { login } from './auth';

/**
 * Parent / student pass: on universities View and Compare open the pass pop-up; a paid pass (mock Pesapal) opens the
 * profile. Schools are free (owner, 2026-12-28).
 */
const API = process.env.E2E_API_URL ?? 'http://localhost:4000';

/** The site owner can switch the pass off (ACCESS_PASS_REQUIRED=false); each test runs in the mode it is about. */
const passOn = async (page: Page) =>
  ((await (await page.request.get(`${API}/auth/providers`)).json()) as { pass: boolean }).pass;

test('pass switched off: View and Compare open without a pop-up', async ({ page }) => {
  test.skip(await passOn(page), 'The parent pass is on');
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  const first = page.getByTestId('result-card').first();
  await first.getByRole('button', { name: 'Compare' }).click();
  await expect(page.getByRole('dialog', { name: 'Enter your phone number' })).toHaveCount(0);
  await first.getByRole('link', { name: /^view/i }).click();
  await expect(page).toHaveURL(/\/schools\/[^/?]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: /fees/i }).first()).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Enter your phone number' })).toHaveCount(0);
});

test('schools are free: View and Compare open without a pop-up, also with the pass on', async ({ page }) => {
  test.skip(!(await passOn(page)), 'The parent pass is switched off');
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  const first = page.getByTestId('result-card').first();
  await first.getByRole('button', { name: 'Compare' }).click();
  await first.getByRole('link', { name: /^view/i }).click();
  await expect(page).toHaveURL(/\/schools\/[^/?]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Enter your phone number' })).toHaveCount(0);
});

test('bursaries without a pass: the list shows, the details ask for a pass', async ({ page }) => {
  test.skip(!(await passOn(page)), 'The parent pass is switched off');
  await page.goto('/bursaries');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('Who can apply and how')).toHaveCount(0);
  await page
    .getByRole('button', { name: /^see details/i })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: 'Enter your phone number' })).toBeVisible();
});

test('without a pass, View opens the pop-up at the phone step; a direct link goes to the list', async ({
  page,
}) => {
  test.skip(!(await passOn(page)), 'The parent pass is switched off');
  await page.goto('/institutions');
  await page.waitForLoadState('networkidle'); // hydrated, so the click is handled by the pass check
  const first = page.getByTestId('result-card').first();
  await first.getByRole('link', { name: /^view/i }).click();
  const dialog = page.getByRole('dialog', { name: 'Enter your phone number' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Phone number')).toBeVisible();
  await expect(page).toHaveURL(/\/institutions$/);

  await dialog.getByRole('button', { name: 'Close' }).click();
  await first.getByRole('button', { name: 'Compare' }).click();
  await expect(page.getByRole('dialog', { name: 'Enter your phone number' })).toBeVisible();

  const r = (await (
    await page.request.get(`${API}/search?category=institutions&view=institutions&pageSize=1`)
  ).json()) as {
    results: { slug: string; name: string }[];
  };
  // No locked page any more (owner, 2026-12-18): a direct link goes to the full list.
  await page.goto(`/institutions/${r.results[0]!.slug}`);
  await expect(page).toHaveURL(/\/universities$/);
  await expect(page.getByText('Send message')).toHaveCount(0);
});

test('a logged-in parent buys a pass inside the pop-up and lands on the profile', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one purchase per run is enough');
  test.setTimeout(90_000);
  await login(page, '+256700000002');
  const me = (await (await page.request.get(`${API}/access/me`)).json()) as { unlocked: boolean };
  test.skip(me.unlocked, 'This demo parent already has a pass from an earlier run');

  await page.goto('/institutions');
  await page.waitForLoadState('networkidle');
  await page.getByTestId('result-card').first().getByRole('link', { name: /^view/i }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose a pass' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('radio', { name: /day pass/i }).check();
  await dialog.getByRole('button', { name: /^pay/i }).click();

  const frame = page.frameLocator('iframe[title="Pesapal payment"]');
  const pay = frame.getByRole('button', { name: /pay with mobile money/i });
  const mock = await pay
    .waitFor({ timeout: 20_000 })
    .then(() => true)
    .catch(() => false);
  test.skip(!mock, 'Needs PESAPAL_ENV=mock');
  // By keyboard: Playwright's mouse misses inside a frame while the site is zoomed (html zoom in globals.css).
  // Again when the key came before the frame was ready.
  const done = page.getByRole('dialog', { name: 'Your pass is active' });
  await expect(async () => {
    if (await pay.isVisible()) await pay.press('Enter', { timeout: 2_000 });
    await expect(done).toBeVisible({ timeout: 4_000 });
  }).toPass({ timeout: 25_000 });
  await done.getByRole('button', { name: 'Continue' }).click();
  // Congratulations over the profile that opens; it goes away by itself.
  const party = page.getByRole('status').filter({ hasText: 'Congratulations!' });
  await expect(party).toBeVisible();
  await expect(page).toHaveURL(/\/(institutions|programmes)\/[^/?#]+/);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/cel-profile.png' });
  await expect(party).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // My pass pop-up shows the payment.
  await page.getByRole('button', { name: 'My pass' }).first().click();
  const mine = page.getByRole('dialog', { name: 'My pass' });
  await expect(mine.getByText('Day pass').first()).toBeVisible();
  await expect(mine.getByText('Active', { exact: true })).toBeVisible();
  await expect(mine.getByText('Paid').first()).toBeVisible();
});

test('home page without a pass: View on a university goes to the full list, not the pop-up', async ({
  page,
}) => {
  test.skip(!(await passOn(page)), 'The parent pass is switched off');
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('tab', { name: /universit/i }).click();
  await page.getByTestId('result-card').first().getByRole('link', { name: /^view/i }).click();
  await expect(page).toHaveURL(/\/institutions\?view=institutions&sort=rating$/);
  await expect(page.getByRole('dialog', { name: 'Enter your phone number' })).toHaveCount(0);
});
