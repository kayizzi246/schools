import { expect, test, type Page } from '@playwright/test';

/** The Saved panel (there is no saved page). The API is answered here, so no real saved items are changed. */
const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
const cors = {
  'access-control-allow-origin': 'http://localhost:3001',
  'access-control-allow-credentials': 'true',
  'access-control-allow-headers': 'content-type',
};
const school = {
  id: 'item-1',
  targetType: 'SCHOOL',
  targetId: 'school-1',
  school: {
    slug: 'demo-school',
    name: 'Demo Hill School',
    minFeeUGX: 450000,
    levels: ['PRIMARY'],
    boardingType: 'DAY',
    district: { name: 'Wakiso' },
    imageUrl: null,
  },
  institution: null,
  programme: null,
  material: null,
};

async function mock(page: Page, loggedIn: boolean) {
  const json = (body: unknown, status = 200) => ({
    status,
    headers: cors,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
  // The API's login marker: without it the site does not even ask who is logged in.
  if (loggedIn)
    await page.context().addCookies([{ name: 'sp_in', value: '1', domain: 'localhost', path: '/' }]);
  await page.route(`${API}/auth/refresh`, (r) => r.fulfill(json({}, 401)));
  await page.route(`${API}/me`, (r) =>
    r.fulfill(
      loggedIn
        ? json({ id: 'u1', name: 'Parent', phone: '+256700000001', role: 'LEARNER', memberships: [] })
        : json({}, 401),
    ),
  );
  await page.route(`${API}/shortlist`, (r) => r.fulfill(json([school])));
  await page.route(`${API}/shortlist/ids`, (r) => r.fulfill(json(['school-1'])));
  await page.route(`${API}/shortlist/toggle`, (r) => r.fulfill(json({ shortlisted: false })));
}

async function openPanel(page: Page) {
  const heart = page.getByRole('button', { name: /^Saved(, \d+ items?)?$/ });
  if ((page.viewportSize()?.width ?? 0) < 640) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Saved' }).click();
  } else await heart.click();
  const panel = page.getByRole('dialog', { name: 'Saved' });
  await expect(panel).toBeVisible();
  return panel;
}

test('the heart opens the Saved panel on the right, and items can be removed', async ({ page }) => {
  await mock(page, true);
  await page.goto('/how-it-works');
  const panel = await openPanel(page);
  await expect(page).toHaveURL(/\/how-it-works$/);
  await expect(panel.getByRole('link', { name: 'Demo Hill School' })).toHaveAttribute(
    'href',
    '/schools/demo-school',
  );
  // It sits against the right edge once it has slid in.
  await expect
    .poll(async () => {
      const b = await panel.boundingBox();
      const w = await page.evaluate(() => window.innerWidth);
      return b ? Math.abs(Math.round(b.x + b.width) - w) : 999;
    })
    .toBeLessThanOrEqual(20);
  await panel.getByRole('button', { name: 'Remove Demo Hill School' }).click();
  await expect(panel).toContainText('Nothing saved yet');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
});

test('the heart shows how many items are saved', async ({ page }) => {
  await mock(page, true);
  await page.goto('/how-it-works');
  const phone = (page.viewportSize()?.width ?? 0) < 640;
  const menu = page.getByRole('dialog', { name: 'Menu' });
  if (phone) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(menu.getByRole('button', { name: 'Saved' })).toContainText('1');
    await menu.getByRole('button', { name: 'Saved' }).click();
  } else {
    const heart = page.getByRole('button', { name: 'Saved, 1 item' });
    await expect(heart).toContainText('1');
    await heart.click();
  }
  // Taking the last one off the list takes the number away.
  await page.getByRole('button', { name: 'Remove Demo Hill School' }).click();
  await page.keyboard.press('Escape');
  if (phone) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(menu.getByRole('button', { name: 'Saved' })).toHaveText('Saved');
  } else await expect(page.getByRole('button', { name: 'Saved', exact: true })).toHaveText('');
});

test('logged out, the panel asks to log in and comes back to it', async ({ page }) => {
  await mock(page, false);
  await page.goto('/how-it-works');
  const panel = await openPanel(page);
  await expect(panel.getByRole('link', { name: 'Log in' })).toHaveAttribute(
    'href',
    `/login?next=${encodeURIComponent('/how-it-works#saved')}`,
  );
});

test('the old saved page address opens the panel on the home page', async ({ page }) => {
  await mock(page, true);
  await page.goto('/dashboard/shortlist');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog', { name: 'Saved' })).toBeVisible();
});
