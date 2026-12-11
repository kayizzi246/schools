import { expect, test, type Page } from '@playwright/test';
import { login } from './auth';

/** Acceptance tests AT-01 … AT-11 from docs/SEARCH_SPEC.md §9 (AT-10's SearchLog row and AT-12 are covered in apps/api/test/search.e2e-spec.ts). */

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
const money = (t: string) => Number(t.replace(/[^\d]/g, ''));
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1200) < 768;

async function cards(page: Page) {
  await expect(page.getByTestId('result-count')).toBeVisible();
  return page.getByTestId('result-card');
}

test('AT-01 schools search goes to a shareable URL with only matching verified schools', async ({ page }) => {
  // The home page has no search bar (owner's choice, 2026-12-10): the Schools page's own search does this.
  await page.goto('/schools');
  await page.waitForLoadState('networkidle'); // let React hydrate before typing (cold server)
  await page.getByRole('combobox', { name: 'What', exact: true }).fill('Primary');
  await page.getByRole('combobox', { name: 'Where', exact: true }).fill('Wakiso');
  await page
    .getByRole('search')
    .getByRole('button', { name: /^search$/i })
    .click();
  await expect(page).toHaveURL(/\/schools\?q=Primary&where=wakiso/);
  const list = await cards(page);
  const n = await list.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    await expect(list.nth(i)).toContainText('Wakiso');
    await expect(list.nth(i)).toContainText(/Primary/);
    await expect(list.nth(i)).toContainText('Verified');
  }
});

test('AT-02 where box is typo tolerant and waits for 2 characters', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => r.url().includes('/search/suggest') && requests.push(r.url()));
  await page.goto('/schools');
  const where = page.getByRole('combobox').nth(1);
  await where.click();
  await where.pressSequentially('k', { delay: 50 });
  await page.waitForTimeout(600);
  expect(requests).toHaveLength(0);
  await where.pressSequentially('ampla', { delay: 50 });
  await expect(page.getByRole('option', { name: /Kampala/ }).first()).toBeVisible();
  expect(requests.length).toBeGreaterThan(0);
});

test('AT-03 fees and boarding filters', async ({ page }) => {
  await page.goto('/schools?feesMax=1000000&boarding=BOARDING');
  const list = await cards(page);
  const fees = await list.getByTestId('fees-from').allInnerTexts();
  expect(fees.length).toBeGreaterThan(0);
  for (const f of fees) expect(money(f)).toBeLessThanOrEqual(1_000_000);
  const chips = page.getByTestId('filter-chip');
  await expect(chips.filter({ hasText: 'Up to UGX 1,000,000' })).toBeVisible();
  await expect(chips.filter({ hasText: 'Boarding' })).toBeVisible();
});

test('AT-04 remove a chip, then clear all', async ({ page }) => {
  await page.goto('/schools?q=school&district=kampala&boarding=DAY&gender=MIXED');
  await cards(page);
  await page.getByTestId('filter-chip').filter({ hasText: 'Day' }).first().click();
  await expect(page).not.toHaveURL(/boarding=DAY/);
  await expect(page).toHaveURL(/gender=MIXED/);
  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(page).toHaveURL(/\/schools\?q=school$/);
  await expect(page.getByTestId('filter-chip')).toHaveCount(0);
});

test('AT-05 the same URL gives the same results in a new tab', async ({ page, context }) => {
  const url = '/schools?level=PRIMARY&curriculum=UNEB&sort=rating';
  await page.goto(url);
  const a = await (await cards(page)).locator('h3').allInnerTexts();
  const other = await context.newPage();
  await other.goto(url);
  const b = await (await cards(other)).locator('h3').allInnerTexts();
  expect(b).toEqual(a);
});

test('AT-06 lowest price is ascending across pages 1 and 2', async ({ request }) => {
  // Pages are checked through the same API the page renders from, so this does not depend on the page size on phones.
  const one = await (await request.get(`${API}/search?category=schools&sort=price_asc&page=1`)).json();
  const two = await (await request.get(`${API}/search?category=schools&sort=price_asc&page=2`)).json();
  const fees = [...one.results, ...two.results].map((r: { feesFrom: number }) => r.feesFrom);
  expect(fees.length).toBeGreaterThan(20);
  expect(fees).toEqual([...fees].sort((x, y) => x - y));
});

test('AT-06 lowest price on the page', async ({ page }) => {
  await page.goto('/schools?sort=price_asc');
  const fees = (await (await cards(page)).getByTestId('fees-from').allInnerTexts()).map(money);
  expect(fees).toEqual([...fees].sort((x, y) => x - y));
  expect(await page.getByTestId('result-card').and(page.locator('[data-featured]')).count()).toBe(0);
});

test.describe('AT-07 nearest', () => {
  test.use({ geolocation: { latitude: 0.3476, longitude: 32.5825 }, permissions: ['geolocation'] });
  test('results within 5 km, ascending', async ({ page }) => {
    await page.goto('/schools?lat=0.3476&lng=32.5825&radiusKm=5&sort=distance');
    const texts = await (await cards(page)).allInnerTexts();
    const km = texts.map((t) => Number(/([\d.]+) km/.exec(t)?.[1]));
    expect(km.length).toBeGreaterThan(0);
    for (const k of km) expect(k).toBeLessThanOrEqual(5);
    expect(km).toEqual([...km].sort((x, y) => x - y));
  });
});

test('AT-08 featured: at most 3 and only when they match', async ({ page, request }) => {
  await page.goto('/schools');
  await cards(page);
  const featured = page.locator('[data-testid="result-card"][data-featured]');
  const n = await featured.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(3);
  for (let i = 0; i < n; i++) await expect(featured.nth(i)).toContainText('Featured');
  // A featured school never shows for a district it is not in.
  const res = await (await request.get(`${API}/search?category=schools&district=mbarara`)).json();
  for (const r of res.results as { featured: boolean; district: string }[])
    if (r.featured) expect(r.district).toBe('Mbarara');
});

test('AT-09 compare: max 3, same category, 3 columns', async ({ page }) => {
  // Compare needs a parent pass; staff need none (the pass itself is tested in pass.spec.ts).
  await login(page, '+256700000010');
  await page.goto('/schools');
  const list = await cards(page);
  for (let i = 0; i < 3; i++) await list.nth(i).getByRole('button', { name: 'Compare' }).click();
  await list.nth(3).getByRole('button', { name: 'Compare' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /up to 3/i })).toBeVisible();

  await page.goto('/institutions');
  await (await cards(page)).first().getByRole('button', { name: 'Compare' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /same kind/i })).toBeVisible();

  await page.goto('/compare');
  await expect(page.getByTestId('compare-col')).toHaveCount(3);
});

test('AT-10 nonsense query shows the empty state with suggestions', async ({ page }) => {
  await page.goto('/schools?q=zzqxw');
  const empty = page.getByTestId('empty-state');
  await expect(empty).toBeVisible();
  await expect(empty).toContainText(/No results/i);
  await expect(empty.getByRole('link').first()).toBeVisible();
});

// The owner replaced the filter sheet with three dropdowns above the list (2026-12-10).
test('AT-11 phone: the dropdowns filter the list with no horizontal scroll', async ({ page }) => {
  test.skip(!isPhone(page), 'phone layout only');
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/schools');
  await cards(page);
  await page.waitForLoadState('networkidle');
  const drops = page.getByTestId('quick-filters');
  await drops.getByTestId('drop-boarding').click();
  await page
    .getByRole('listbox', { name: 'Day or boarding' })
    .getByRole('option', { name: 'Boarding', exact: true })
    .click();
  await expect(page).toHaveURL(/boarding=BOARDING/);
  await drops.getByTestId('drop-gender').click();
  await page
    .getByRole('listbox', { name: 'Gender' })
    .getByRole('option', { name: 'Mixed', exact: true })
    .click();
  await expect(page).toHaveURL(/boarding=BOARDING.*gender=MIXED|gender=MIXED.*boarding=BOARDING/);
  await expect(drops.getByTestId('drop-boarding')).toHaveAccessibleName('Day or boarding: Boarding');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('each category has its own search page; old /search links redirect', async ({ page }) => {
  await page.goto('/search?category=institutions&q=nursing');
  await expect(page).toHaveURL(/\/institutions\?q=nursing$/);
  await expect(page.getByTestId('search-heading')).toHaveText(/Universities & colleges/i);
  await page.goto('/materials');
  await expect(page.getByTestId('search-heading')).toHaveText(/E-Learning/i);
});

test('section pages: searching on /schools/primary stays there', async ({ page }) => {
  await page.goto('/schools/primary');
  await expect(page.getByTestId('search-heading')).toHaveText('Primary schools');
  await page.getByRole('combobox', { name: 'What', exact: true }).fill('school');
  await page
    .getByRole('search')
    .getByRole('button', { name: /^search$/i })
    .click();
  await expect(page).toHaveURL(/\/schools\/primary\?q=school$/);
  await page.waitForLoadState('networkidle');
  await page.getByTestId('quick-filters').getByTestId('drop-gender').click();
  await page
    .getByRole('listbox', { name: 'Gender' })
    .getByRole('option', { name: 'Girls', exact: true })
    .click();
  await expect(page).toHaveURL(/\/schools\/primary\?.*gender=GIRLS/);
});
