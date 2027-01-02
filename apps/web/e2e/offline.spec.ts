import { expect, test } from '@playwright/test';

/** No signal: a page seen before still opens with its design, any other shows our own "No connection" page. */
test('without a connection the pages keep their design', async ({ page, context }) => {
  await page.goto('/how-it-works');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.reload();
  // Saved after the page is shown: wait for the copies.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const saved = await Promise.all(
          (await caches.keys()).map(async (k) => (await caches.open(k)).keys()),
        );
        const urls = saved.flat().map((r) => r.url);
        return urls.some((u) => u.endsWith('.css')) && urls.some((u) => u.endsWith('/how-it-works'));
      }),
    )
    .toBe(true);

  await context.setOffline(true);
  await page.goto('/how-it-works');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /geist/i);

  await page.goto('/schools/never-opened-before');
  await expect(page.getByRole('heading', { name: 'No connection' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Try again' })).toHaveCSS(
    'background-color',
    'rgb(243, 156, 50)',
  );

  await context.setOffline(false);
  await page.getByRole('link', { name: 'Home page' }).click();
  await expect(page.getByRole('navigation').first()).toBeVisible();
});
