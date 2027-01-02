import { expect, test } from '@playwright/test';
import { login } from './auth';

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';

test('"Rate it" goes down to the stars, and the rating shows at once without bad words', async ({
  page,
  browser,
}, info) => {
  // One rating per person and school: each screen size has its own person.
  await login(page, info.project.name === 'phone' ? '+256700000002' : '+256700000001');
  const mine = (await (await page.request.get(`${API}/reviews/mine`)).json()) as { targetId: string }[];
  const { results } = (await (await page.request.get(`${API}/search?category=schools`)).json()) as {
    results: { id: string; slug: string; name: string }[];
  };
  const s = results.find((r) => !mine.some((m) => m.targetId === r.id))!;
  await page.addInitScript((item) => localStorage.setItem('recent-listings', JSON.stringify([item])), {
    id: s.id,
    kind: 'schools',
    href: `/schools/${s.slug}`,
    name: s.name,
    place: 'Uganda',
    logoUrl: null,
  });
  await page.goto('/');
  await page.getByRole('link', { name: /^Rate it/ }).click();
  await expect(page).toHaveURL(/#rate$/);
  const part = page.locator('#reviews');
  await expect(part.getByText('Your rating')).toBeInViewport();
  await expect(part.getByRole('heading', { name: 'Reviews' })).toBeInViewport();

  await part.locator('label').filter({ hasText: '4 stars' }).click();
  await part.getByLabel('Comment (optional)').fill('Kind teachers, stupid gate');
  const sent = page.waitForResponse((r) => r.url().endsWith('/reviews') && r.request().method() === 'POST');
  await part.getByRole('button', { name: 'Send review' }).click();
  const { id } = (await (await sent).json()) as { id: string };
  try {
    await expect(part.getByText('Your rating is live')).toBeVisible();
    await expect(part.getByText('Kind teachers, *** gate').first()).toBeVisible();
  } finally {
    // Leaves the demo school as it was.
    const admin = await browser.newPage();
    await login(admin, '+256700000010');
    expect((await admin.request.delete(`${API}/admin/queue/review/${id}`)).ok()).toBe(true);
    await admin.close();
  }
});

test('"Is this your school?" only on a page nobody runs, straight to its numbers', async ({ page }) => {
  type Page = { id: string; slug: string; name: string; claimed: boolean };
  const get = async <T>(path: string) => (await (await page.request.get(`${API}${path}`)).json()) as T;
  const pages = async (q: string) => {
    const { results } = await get<{ results: { slug: string }[] }>(`/search?category=schools&q=${q}`);
    return Promise.all(results.slice(0, 10).map((r) => get<Page>(`/schools/${r.slug}`)));
  };
  const free = (await pages('')).find((s) => !s.claimed)!;
  const taken = (await pages('Lakeview')).find((s) => s.claimed)!; // the demo school with a team
  const card = page.getByTestId('claim-page').filter({ visible: true });

  await page.goto(`/schools/${taken.slug}`);
  await expect(page.getByRole('heading', { level: 1, name: taken.name })).toBeVisible();
  await expect(card).toHaveCount(0);

  await page.goto(`/schools/${free.slug}`);
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('svg g').first()).toBeAttached();
  await card.getByRole('link', { name: 'Click here to claim it for free' }).click();
  await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
  await expect(page.getByText(free.name).first()).toBeVisible();
  await expect(page.getByRole('searchbox')).toHaveCount(0);
});

test('an area has its own page, found from its district', async ({ page }) => {
  await page.goto('/schools/kampala');
  const areas = page.getByRole('navigation', { name: 'Areas' });
  await areas.getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/^Schools in .+, Kampala$/);
  await page.getByRole('link', { name: 'Primary schools' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/^Primary schools in .+, Kampala$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const sitemap = await (await page.request.get('/sitemap.xml')).text();
  expect(sitemap).toMatch(/\/schools\/ntinda</);
});

test('the card for schools: a moving picture that can be paused, and the way in', async ({ page }) => {
  await page.goto('/schools');
  const card = page.getByRole('complementary', { name: 'More from us' }).getByTestId('claim-card');
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('svg g').first()).toBeAttached();
  await card.getByRole('button', { name: 'Pause the animation' }).click();
  await expect(card.getByRole('button', { name: 'Play the animation' })).toBeVisible();
  await expect(card.getByRole('link', { name: 'Start now' })).toHaveAttribute('href', '/for-schools');
});

test('a review without an account: phone in a pop-up, and it is sent without leaving the page', async ({
  page,
  browser,
}, info) => {
  const { sms } = (await (await page.request.get(`${API}/auth/providers`)).json()) as { sms: boolean };
  test.skip(sms, 'the code goes to a real phone');
  const { results } = (await (await page.request.get(`${API}/search?category=schools`)).json()) as {
    results: { slug: string }[];
  };
  const at = `/schools/${results[info.project.name === 'phone' ? 5 : 6]!.slug}`;
  await page.goto(at);
  const part = page.locator('#reviews');
  await part.getByRole('button', { name: 'Write a review' }).click();
  await part.locator('label').filter({ hasText: '5 stars' }).click();
  await part.getByLabel('Comment (optional)').fill('Good school');
  await part.getByRole('button', { name: 'Send review' }).click();
  const ask = page.getByRole('dialog');
  // A new number each time.
  await ask.getByLabel('Phone number').fill(`0770${String(Date.now()).slice(-6)}`);
  await ask.getByRole('button', { name: 'Continue' }).click();
  await ask.getByLabel('Password', { exact: true }).fill('Demo1234');
  const sent = page.waitForResponse((r) => r.url().endsWith('/reviews') && r.request().method() === 'POST');
  await ask.getByRole('button', { name: 'Continue' }).click();
  const { id } = (await (await sent).json()) as { id: string };
  const admin = await browser.newPage();
  try {
    await expect(part.getByText('Your rating is live')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${at}$`));
  } finally {
    await login(admin, '+256700000010');
    expect((await admin.request.delete(`${API}/admin/queue/review/${id}`)).ok()).toBe(true);
    await admin.close();
  }
});
