import { expect, test } from '@playwright/test';
import { login } from './auth';

/** What parents and students ran into when they tried the site (2026-12-19). */

const phone = (page: { viewportSize(): { width: number } | null }) =>
  (page.viewportSize()?.width ?? 1200) < 768;

test('everyday words: the page says what it looked for', async ({ page }) => {
  await page.goto('/schools?q=senior%20one%20mukono');
  await expect(page.locator('#main').getByTestId('read-as')).toHaveText('Showing: O-Level · in Mukono');
  const cards = page.getByTestId('result-card');
  expect(await cards.count()).toBeGreaterThan(0);
  await expect(cards.first()).toContainText('Mukono');
});

test('a district without schools: plain words and a way on', async ({ page }) => {
  // With the old-site schools in the database every district may have some: then there is nothing to see.
  const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
  const get = async (p: string) => (await page.request.get(`${api}${p}`)).json();
  const full = new Set(((await get('/districts')) as { slug: string }[]).map((d) => d.slug));
  const { districts } = (await get('/lists')) as { districts: { slug: string; name: string }[] };
  const none = districts.find((d) => !full.has(d.slug));
  test.skip(!none, 'every district has schools');
  await page.goto(`/schools?q=secondry%20${encodeURIComponent(none!.name)}`);
  const empty = page.locator('#main').getByTestId('empty-state');
  await expect(empty).toContainText(`No schools in ${none!.name} yet`);
  await empty.getByRole('link', { name: /in other places/ }).click();
  await expect(page.getByTestId('result-card').first()).toBeVisible();
});

test('secondary stays chosen when a place is picked', async ({ page }) => {
  await page.goto('/schools/secondary');
  await page.waitForLoadState('networkidle');
  const panel = page.getByTestId('search-panel');
  await panel.getByRole('button', { name: /^Location / }).click();
  await page
    .getByRole('listbox', { name: 'Location' })
    .getByRole('option', { name: 'Mukono', exact: true })
    .click();
  await page.getByRole('button', { name: /^Show / }).click();
  await expect(page).toHaveURL(/\/schools\/secondary\?district=mukono/);
  await expect(panel.getByRole('button', { name: /^Level / })).toContainText('Secondary');
});

test('header search opens the directory that has the answer', async ({ page }) => {
  await page.goto('/how-it-works');
  await page.waitForLoadState('networkidle');
  await page
    .getByRole('button', { name: /^Search/ })
    .first()
    .click();
  await page.getByRole('combobox', { name: 'Search' }).fill('nursing certificate');
  await expect(page.getByRole('option').first()).toContainText('Courses for “nursing certificate”');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/institutions\?.*q=nursing/);
  await expect(page.getByTestId('result-card').first()).toBeVisible();
});

test('back to courses opens the list of courses', async ({ page }) => {
  await page.goto('/programmes/certificate-in-nursing-lsu');
  const href = await page.getByRole('link', { name: 'Back to courses' }).getAttribute('href');
  expect((await page.request.get(href!)).status()).toBe(200);
});

test('the menu slides in and closes', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Open menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu).toBeInViewport({ ratio: 1 });
  await expect(menu.getByRole('link', { name: 'How it works' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('saving without an account: a pop-up asks for the phone number, the list stays', async ({ page }) => {
  await page.goto('/materials?q=maths');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Phone number')).toBeVisible();
  // Without SMS (tests) the button has other words.
  await expect(dialog.getByRole('button', { name: /^(Send me a code|Continue)$/ })).toBeVisible();
  await expect(page).toHaveURL(/\/materials\?q=maths$/);
});

test('a shared link has a picture, a title and one address', async ({ page }) => {
  for (const path of ['/', '/schools', '/schools/primary', '/materials/past-papers', '/bursaries']) {
    await page.goto(path);
    const attr = (sel: string, name: string) => page.locator(sel).first().getAttribute(name);
    const image = await attr('meta[property="og:image"]', 'content');
    expect(image, path).toContain('/images/share.jpg');
    expect(await attr('meta[property="og:title"]', 'content'), path).toBeTruthy();
    expect(await attr('meta[name="description"]', 'content'), path).toBeTruthy();
    expect(new URL((await attr('link[rel="canonical"]', 'href'))!).pathname, path).toBe(path);
  }
  expect((await page.request.get('/images/share.jpg')).status()).toBe(200);
});

test('phone: fees filter, fees table without scrolling, and Buy always in reach', async ({ page }) => {
  test.skip(!phone(page), 'phone layout only');
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  await page
    .getByTestId('search-panel')
    .getByRole('button', { name: /^Fees per term / })
    .click();
  await page.getByRole('option', { name: 'Up to 800,000' }).click();
  await expect(page).toHaveURL(/feesMax=800000/);
  await page.getByTestId('result-card').first().waitFor();
  await page.goto('/schools/emerald-nursery-primary-school-jinja');
  const box = page.getByLabel('Fees per class');
  await expect(box).toBeAttached();
  expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.goto('/materials');
  await page.getByTestId('result-card').first().getByRole('link').first().click();
  await expect(page).toHaveURL(/\/materials\/.+/);
  await expect(
    page.getByRole('region', { name: /this material/ }).getByRole('button', { name: /Buy for|Get it free/ }),
  ).toBeInViewport();
});

test('share: on a computer it opens WhatsApp with the link', async ({ page }) => {
  test.skip(phone(page), 'phones open their own share list');
  await page.goto('/schools/emerald-nursery-primary-school-jinja');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => {
    window.open = (u) => {
      document.title = String(u);
      return null;
    };
  });
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page).toHaveTitle(/^https:\/\/wa\.me\/\?text=.*emerald-nursery-primary-school-jinja/);
});

test('"Manage my school" shows only to the people of that school', async ({ page }) => {
  const manage = page.getByRole('link', { name: 'Manage my school' });
  const open = async (slug: string) => {
    await page.goto(`/schools/${slug}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
  };
  await open('lakeview-nursery-school-kampala');
  await expect(manage).toHaveCount(0);
  await login(page, '+256700000003'); // runs Lakeview
  await open('lakeview-nursery-school-kampala');
  await expect(manage).toBeVisible();
  await open('crane-college-wakiso');
  await expect(manage).toHaveCount(0);
});

test('school, university and course pages: the name comes above the photos', async ({ page, request }) => {
  const api = process.env.E2E_API_URL ?? 'http://localhost:4000';
  await login(page, '+256700000010'); // universities need a pass; staff need none
  const first = async (path: string) =>
    ((await (await request.get(`${api}${path}`)).json()) as { results: { slug: string }[] }).results[0]!.slug;
  const university = await first('/search?category=institutions&view=institutions');
  const { programmes } = (await (await page.request.get(`${api}/institutions/${university}`)).json()) as {
    programmes: { slug: string }[];
  };
  for (const path of [
    `/schools/${await first('/search?category=schools')}`,
    `/institutions/${university}`,
    `/programmes/${programmes[0]!.slug}`,
  ]) {
    await page.goto(path);
    const [h1, region] = [
      page.getByRole('heading', { level: 1 }),
      page.getByRole('region', { name: 'Photos' }),
    ];
    // The page streams in: measure when both are there.
    await expect(h1).toBeVisible();
    await expect(region).toBeVisible();
    const [name, photos] = [await h1.boundingBox(), await region.boundingBox()];
    expect(name!.y + name!.height, path).toBeLessThan(photos!.y);
  }
});

test('school page: photos open in the viewer, reviews after the contact details', async ({ page }) => {
  await page.goto('/schools');
  await page.getByTestId('result-card').first().locator('h3 a').click();
  const photos = page.getByRole('region', { name: 'Photos' });
  const tiles = photos.getByRole('button', { name: /^Open photo/ });
  await expect(tiles.nth(1)).toBeVisible();
  // Any photo opens the full-screen viewer on itself.
  await tiles.nth(1).click();
  const viewer = page.getByRole('dialog');
  await expect(viewer.getByText(/^2 \/ \d+$/)).toBeVisible();
  await viewer.getByRole('button', { name: 'Next photo' }).click();
  await viewer.getByRole('button', { name: 'Close photos' }).click();
  await expect(tiles.nth(1)).toBeFocused();

  const top = async (name: string) =>
    (await page.getByRole('heading', { level: 2, name, exact: true }).boundingBox())!.y;
  expect(await top('Contact & location')).toBeLessThan(await top('Reviews'));
  // Without an account: the stars open here, and the phone number is asked in a pop-up only when sending.
  await page.getByRole('button', { name: 'Write a review' }).click();
  await page.locator('#reviews label').filter({ hasText: '5 stars' }).click();
  await page.getByRole('button', { name: 'Send review' }).click();
  await expect(page.getByRole('dialog', { name: 'Enter your phone number' })).toBeVisible();
  await expect(page).toHaveURL(/\/schools\//);
});

test('the bar at the bottom of a school page fits every phone', async ({ page }) => {
  test.skip(!phone(page), 'laptops have the contact card');
  await page.goto('/schools');
  await page.getByTestId('result-card').first().locator('h3 a').click();
  const bar = page.locator('nav.contact-bar');
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [820, 1180],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(bar).toBeVisible();
    for (const a of await bar.getByRole('link').all()) {
      const b = (await a.boundingBox())!;
      expect(b.height, `${width}`).toBeGreaterThanOrEqual(44);
      expect(b.x, `${width}`).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, `${width}`).toBeLessThanOrEqual(width);
      // One line of words, never cut or wrapped.
      expect(await a.evaluate((e) => e.scrollWidth <= e.clientWidth), `${width}`).toBe(true);
    }
  }
});

test('Back on a school page returns to the list with its filters', async ({ page }) => {
  await page.goto('/schools?boarding=DAY&district=kampala');
  await page.waitForLoadState('networkidle');
  await page.getByTestId('result-card').first().locator('h3 a').click();
  await expect(page).toHaveURL(/\/schools\/[a-z0-9-]+$/);
  await page.getByRole('link', { name: 'Back to schools' }).click();
  await expect(page).toHaveURL(/\/schools\?boarding=DAY&district=kampala/);
});

test('nothing found: a way to add the school, and no empty promise', async ({ page }) => {
  await page.goto('/schools?q=qwxyzzy');
  const empty = page.locator('#main').getByTestId('empty-state').filter({ visible: true });
  await expect(empty.getByRole('link', { name: 'Add it free' })).toHaveAttribute(
    'href',
    '/register?type=SCHOOL_ADMIN',
  );
  await page.goto('/materials?type=COURSE&yearMin=2099');
  await expect(empty).toBeVisible();
  await expect(empty).not.toContainText('But we found these');
});

test('Google: every school is in the sitemap, boarding schools have a page', async ({ page, request }) => {
  const api = process.env.E2E_API_URL ?? 'http://localhost:4000';
  const { schools } = (await (await request.get(`${api}/sitemap-data`)).json()) as {
    schools: { slug: string; updatedAt: string }[];
  };
  const map = await (await page.request.get('/sitemap.xml')).text();
  // The list is kept for an hour: schools added just now come a little later.
  const settled = schools.filter((s) => Date.now() - new Date(s.updatedAt).getTime() > 2 * 3600_000);
  expect(settled.length).toBeGreaterThan(5);
  for (const s of settled) expect(map).toContain(`/schools/${s.slug}</loc>`);
  await page.goto('/schools/boarding');
  await expect(page.getByTestId('search-heading').filter({ visible: true })).toHaveText('Boarding schools');
  await expect(page.getByTestId('result-card').first()).toBeVisible();
  // No made-up address anywhere.
  await expect(page.locator('a[href*="example.ug"]')).toHaveCount(0);
});

test('phone: a school and a university page go straight to the point', async ({ page, request }) => {
  test.skip(!phone(page), 'phone layout only');
  const api = process.env.E2E_API_URL ?? 'http://localhost:4000';
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/schools');
  await page.getByTestId('result-card').first().locator('h3 a').click();
  // One tap on the row calls; what is not known is not said on a phone.
  const contact = page.getByRole('list', { name: 'Contact' });
  const call = contact.getByRole('link', { name: /Call$/ });
  await expect(call).toHaveAttribute('href', /^tel:/);
  for (const row of await contact.getByRole('link').all())
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(page.getByText('Not given').filter({ visible: true })).toHaveCount(0);
  // Call stands in the bar and in the contact rows, not in a third place.
  await expect(page.getByRole('link', { name: 'Call us' })).toHaveCount(0);

  await login(page, '+256700000010');
  const { results } = (await (
    await request.get(`${api}/search?category=institutions&view=institutions`)
  ).json()) as { results: { slug: string }[] };
  await page.goto(`/institutions/${results[0]!.slug}`);
  const courses = page.getByRole('region', { name: /^Programmes/ });
  await expect(courses.getByRole('link').first()).toBeVisible();
  await expect(courses.getByRole('table')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
});

test('the home page is never wider than the phone, also after opening many schools', async ({ page }) => {
  test.skip(!phone(page), 'phones zoom out when a page is too wide');
  const { results } = (await (
    await page.request.get(`${process.env.E2E_API_URL ?? 'http://localhost:4000'}/search?category=schools`)
  ).json()) as { results: { id: string; slug: string; name: string }[] };
  await page.addInitScript(
    (items) => localStorage.setItem('recent-listings', JSON.stringify(items)),
    results.slice(0, 8).map((r) => ({
      id: r.id,
      kind: 'schools',
      href: `/schools/${r.slug}`,
      name: r.name,
      place: 'Wakiso',
      logoUrl: null,
    })),
  );
  await page.goto('/');
  await expect(page.getByTestId('recent')).toBeVisible();
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - screen.width);
  await expect.poll(wide).toBeLessThanOrEqual(0);
});
