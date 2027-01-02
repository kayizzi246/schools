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

test('logged out, the panel asks for the phone number on the same page', async ({ page }) => {
  await mock(page, false);
  await page.goto('/how-it-works');
  const panel = await openPanel(page);
  await panel.getByRole('button', { name: 'Use my phone number' }).click();
  await expect(
    page.getByRole('dialog', { name: 'See what you saved' }).getByLabel('Phone number'),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/how-it-works$/);
});

test('the old saved page address opens the panel on the home page', async ({ page }) => {
  await mock(page, true);
  await page.goto('/dashboard/shortlist');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog', { name: 'Saved' })).toBeVisible();
});

test('a heart without an account: phone and SMS code in a pop-up, then it is saved, on the same page', async ({
  page,
}) => {
  // The API is answered here, with SMS on, so the code step is tried too and no real SMS goes out.
  let inside = false;
  const saved: string[] = [];
  const json = (body: unknown, status = 200) => ({
    status,
    headers: cors,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
  const me = { id: 'u9', name: 'Parent', phone: '+256772123456', role: 'LEARNER', memberships: [] };
  await page.route(`${API}/auth/refresh`, (r) => r.fulfill(json({}, 401)));
  await page.route(`${API}/auth/providers`, (r) => r.fulfill(json({ sms: true, pass: false })));
  await page.route(`${API}/me`, (r) => r.fulfill(inside ? json(me) : json({}, 401)));
  await page.route(`${API}/access/phone`, (r) =>
    r.fulfill(json({ phone: '+256772123456', masked: '0772 *** 456' })),
  );
  await page.route(`${API}/access/phone/verify`, async (r) => {
    if (r.request().method() === 'POST') {
      inside = true;
      await page.context().addCookies([{ name: 'sp_in', value: '1', domain: 'localhost', path: '/' }]);
    }
    await r.fulfill(json({ user: me }));
  });
  await page.route(`${API}/shortlist/ids`, (r) => r.fulfill(json(saved)));
  await page.route(`${API}/shortlist/toggle`, async (r) => {
    if (r.request().method() === 'POST')
      saved.push((r.request().postDataJSON() as { targetId: string }).targetId);
    await r.fulfill(json({ shortlisted: true }));
  });

  await page.goto('/schools/primary');
  const heart = page
    .getByTestId('result-card')
    .nth(1)
    .getByRole('button', { name: /^Saved?$/ });
  const ask = page.getByRole('dialog', { name: 'Save this school' });
  // Closed without a number: nothing is saved.
  await heart.click();
  await ask.getByRole('button', { name: 'Close' }).click();
  await expect(ask).toBeHidden();

  await heart.click();
  await ask.getByLabel('Phone number').fill('0772123456');
  await ask.getByRole('button', { name: 'Send me a code' }).click();
  const code = page.getByRole('dialog', { name: 'Enter the SMS code' });
  await code.getByLabel('Code').fill('123456');
  await code.getByRole('button', { name: 'Continue' }).click();
  await expect(code).toBeHidden();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\/schools\/primary$/);
  expect(saved).toHaveLength(1);
});
