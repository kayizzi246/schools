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

test('the card for schools: a moving picture that can be paused, and the way in', async ({ page }) => {
  await page.goto('/schools');
  const card = page.getByRole('complementary', { name: 'More from us' }).getByTestId('claim-card');
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('svg g').first()).toBeAttached();
  await card.getByRole('button', { name: 'Pause the animation' }).click();
  await expect(card.getByRole('button', { name: 'Play the animation' })).toBeVisible();
  await expect(card.getByRole('link', { name: 'Start now' })).toHaveAttribute('href', '/for-schools');
});
