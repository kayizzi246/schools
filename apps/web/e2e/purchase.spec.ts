import { expect, test } from '@playwright/test';
import { login } from './auth';

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
/** F5: a learner buys a paid material through checkout (PESAPAL_ENV=mock) and finds it in My Library and Purchases. */
test('learner buys a paid material and it appears in My Library', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one purchase per run is enough');
  await login(page, '+256700000002');

  // A paid material the demo student does not own yet.
  const owned = new Set(
    ((await (await page.request.get(`${API}/library`)).json()) as { material: { id: string } }[]).map(
      (i) => i.material.id,
    ),
  );
  const search = (await (
    await page.request.get(`${API}/search?category=materials&sort=price_desc&pageSize=50`)
  ).json()) as { results: { id: string; slug: string; name: string; priceUGX: number }[] };
  const target = search.results.find((m) => m.priceUGX > 0 && !owned.has(m.id));
  test.skip(!target, 'The demo student already owns every paid material — reseed with pnpm db:reset');

  await page.goto(`/materials/${target!.slug}`);
  await page.getByTestId('material-buy').click();
  await page.waitForURL(/\/payments\/mock/);
  test.skip(!page.url().includes('/payments/mock'), 'Needs PESAPAL_ENV=mock');
  await page.getByRole('button', { name: /pay with mobile money/i }).click();
  await page.waitForURL(/\/payments\/return/);
  await expect(page.getByRole('heading', { name: /payment received/i })).toBeVisible({ timeout: 15_000 });

  await page.getByRole('link', { name: 'My Library' }).click();
  await expect(page.getByText(target!.name).first()).toBeVisible();
  await page.goto('/dashboard/orders');
  await expect(page.getByRole('heading', { name: 'Purchases' })).toBeVisible();
  await expect(page.getByText('Paid').first()).toBeVisible();
});
