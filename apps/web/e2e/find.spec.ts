import { expect, test } from '@playwright/test';

/** Very easy to find something, and for Google to read (owner, 2027-01-02). */

test('home: a district in one tap, and all districts', async ({ page }) => {
  await page.goto('/');
  const quick = page.getByTestId('quick-places');
  await expect(quick.getByRole('button', { name: 'Near me' })).toBeVisible();
  await quick.getByRole('link', { name: 'All districts' }).click();
  await expect(page).toHaveURL(/\/districts$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Schools by district');
  await page
    .locator('#main')
    .getByRole('link', { name: /^Mukono/ })
    .click();
  await expect(page).toHaveURL(/\/schools\/mukono$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Schools in Mukono');
  await expect(page.getByTestId('result-card').first()).toBeVisible();
});

test('home: "Near me" asks the phone for its place and lists the nearest schools', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 0.3476, longitude: 32.5825 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByTestId('quick-places').getByRole('button', { name: 'Near me' }).click();
  await expect(page).toHaveURL(/\/schools\?.*lat=0\.34760.*sort=distance/);
});

test('a school page leads to its district, and Google reads the same way', async ({ page }) => {
  await page.goto('/schools/mukono');
  await page.getByTestId('result-card').first().getByRole('link').first().click();
  await expect(page).toHaveURL(/\/schools\/(?!mukono$)/);
  const way = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(way.getByRole('link', { name: 'Mukono' })).toHaveAttribute('href', '/schools/mukono');
  expect(await page.locator('script[type="application/ld+json"]').allTextContents()).toEqual(
    expect.arrayContaining([expect.stringContaining('BreadcrumbList')]),
  );
});

test('every list has a Share button; only the plain page tells Google its list', async ({ page }) => {
  await page.goto('/schools/primary');
  await expect(
    page.getByRole('navigation', { name: 'Order' }).getByRole('button', { name: 'Share' }),
  ).toBeAttached();
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  await page.goto('/schools/primary?boarding=BOARDING');
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  await page.goto('/schools/mukono');
  await expect(page.getByRole('button', { name: 'Share this list' })).toBeVisible();
});

test('the site as text: every page, and a short guide for ChatGPT and others', async ({ request }) => {
  const all = await request.get('/sitemap.txt');
  expect(all.headers()['content-type']).toContain('text/plain');
  const lines = (await all.text()).trim().split('\n');
  const xml = await (await request.get('/sitemap.xml')).text();
  // Other tests add and remove listings at the same time: a few pages of difference is fine.
  const pages = xml.match(/<loc>/g)!.length;
  expect(Math.abs(lines.length - pages)).toBeLessThan(10);
  expect(lines.every((l) => /^https?:\/\/\S+$/.test(l))).toBe(true);
  const guide = await (await request.get('/llms.txt')).text();
  expect(guide).toMatch(/^# SchoolsPortal UG/);
  expect(guide).toContain('/schools/mukono');
});
