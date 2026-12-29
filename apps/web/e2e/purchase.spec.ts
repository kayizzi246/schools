import { expect, test } from '@playwright/test';
import { login } from './auth';

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
/** F5: a learner buys a paid material through checkout (PESAPAL_ENV=mock) and finds it in My Library and Purchases. */
test('learner buys a paid material and it appears in My Library', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one purchase per run is enough');
  test.setTimeout(90_000);
  await login(page, '+256700000002');

  // A paid material the demo student does not own yet.
  const owned = new Set(
    ((await (await page.request.get(`${API}/library`)).json()) as { material: { id: string } }[]).map(
      (i) => i.material.id,
    ),
  );
  type Found = { id: string; slug: string; name: string; priceUGX: number };
  let target: Found | undefined;
  for (let n = 1; n <= 5 && !target; n++) {
    const url = `${API}/search?category=materials&price=PAID&page=${n}`;
    const { results } = (await (await page.request.get(url)).json()) as { results: Found[] };
    target = results.find((m) => m.priceUGX > 0 && !owned.has(m.id));
  }
  test.skip(!target, 'The demo student already owns every paid material — reseed with pnpm db:reset');

  await page.goto(`/materials/${target!.slug}`);
  await page.getByTestId('material-buy').click();
  await page.getByRole('dialog').getByRole('button', { name: /^pay/i }).click();
  const pay = page
    .frameLocator('iframe[title="Pesapal payment"]')
    .getByRole('button', { name: /pay with mobile money/i });
  const mock = await pay
    .waitFor({ timeout: 20_000 })
    .then(() => true)
    .catch(() => false);
  test.skip(!mock, 'Needs PESAPAL_ENV=mock');
  // By keyboard: Playwright's mouse misses inside a frame while the site is zoomed (html zoom in globals.css).
  // Again when the key came before the frame was ready.
  const done = page.getByRole('dialog', { name: 'Payment received' });
  await expect(async () => {
    if (await pay.isVisible()) await pay.press('Enter', { timeout: 2_000 });
    await expect(done).toBeVisible({ timeout: 4_000 });
  }).toPass({ timeout: 25_000 });
  await done.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Congratulations!' })).toBeVisible();
  if (process.env.SHOTS) {
    await page.waitForTimeout(700);
    await page.screenshot({ path: process.env.SHOTS + '/cel-material.png' });
  }

  await page.goto('/dashboard/library');
  await expect(page.getByText(target!.name).first()).toBeVisible();
  await page.goto('/dashboard/orders');
  await expect(page.getByRole('heading', { name: 'Purchases' })).toBeVisible();
  await expect(page.getByRole('main').getByText('Paid').first()).toBeVisible();
});
