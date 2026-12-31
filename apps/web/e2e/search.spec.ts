import { expect, test, type Locator, type Page } from '@playwright/test';
import { login } from './auth';

/** A search-panel dropdown button, found by its label (its name is the label, then the current choice). */
const dropdown = (scope: Locator, label: string) =>
  scope.getByRole('button', { name: new RegExp(`^${label} `) });

/** Open a search-panel dropdown and pick an option (the panel searches straight away). */
async function choose(page: Page, label: string, option: string) {
  await dropdown(page.getByTestId('search-panel'), label).click();
  await page.getByRole('listbox', { name: label }).getByRole('option', { name: option, exact: true }).click();
  await search(page);
}

/** Dropdowns with tick boxes stay open: the button under the list searches. */
async function search(page: Page) {
  const show = page.getByRole('button', { name: /^(Show (results|[\d,]+ .+)|No matches yet)$/ });
  if (await show.isVisible()) await show.click();
}

/** The name search box: it sits in the hero band above the dropdown bar (owner, 2026-12-26). */
const nameBox = (page: Page) => page.getByTestId('hero-search').getByRole('combobox');

/** Acceptance tests AT-01 … AT-11 from docs/SEARCH_SPEC.md §9 (AT-10's SearchLog row and AT-12 are covered in apps/api/test/search.e2e-spec.ts). */

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
const money = (t: string) => Number(t.replace(/[^\d]/g, ''));
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1200) < 768;

async function cards(page: Page) {
  await expect(page.locator('#main').getByTestId('result-count')).toBeAttached();
  return page.getByTestId('result-card');
}

test('AT-01 schools search goes to a shareable URL with only matching verified schools', async ({ page }) => {
  // The home page has no search bar (owner's choice, 2026-12-10): the Schools page's own search does this.
  await page.goto('/schools');
  await page.waitForLoadState('networkidle'); // let React hydrate before typing (cold server)
  await nameBox(page).fill('Primary');
  await choose(page, 'Location', 'Wakiso'); // picking searches straight away
  await expect(page).toHaveURL(/\/schools\?district=wakiso&q=Primary/);
  const list = await cards(page);
  const n = await list.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    await expect(list.nth(i)).toContainText('Wakiso');
    await expect(list.nth(i)).toContainText(/Primary/);
  }
});

test('AT-02 one search bar: name, dropdowns, Filters for the rest', async ({ page }) => {
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  const panel = page.getByTestId('search-panel');
  const all = ['Level', 'Location', 'Faith', 'Fees per term', 'Boarding', 'Gender'];
  // Phones: every dropdown in the sideways row. Wider: the ones that fit, the rest in the Filters dialog.
  const width = page.viewportSize()?.width ?? 1280;
  const inBar = isPhone(page)
    ? all
    : width >= 1280
      ? all
      : width >= 1024
        ? ['Level', 'Location', 'Faith', 'Fees per term', 'Boarding']
        : ['Level', 'Faith', 'Fees per term'];
  for (const name of inBar) await expect(dropdown(panel, name)).toBeVisible();
  await expect(nameBox(page)).toBeVisible();
  // Phones: no Filters button (owner, 2026-12-12); the dropdowns in the bar are all there is.
  if (isPhone(page)) {
    await expect(panel.getByTestId('filters-button')).toBeHidden();
    return;
  }
  await panel.getByTestId('filters-button').click();
  const dialog = page.getByRole('dialog', { name: 'Filters' });
  await expect(dialog.getByRole('group', { name: 'Fees per term (UGX)' })).toBeVisible();
  for (const name of all.filter((n) => !inBar.includes(n)))
    await expect(dropdown(dialog, name)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('search')).toHaveCount(1);
});

test('AT-03 fees and boarding filters', async ({ page }) => {
  await page.goto('/schools?feesMax=1000000&boarding=BOARDING');
  const list = await cards(page);
  const fees = await list.getByTestId('fees-from').allInnerTexts();
  expect(fees.length).toBeGreaterThan(0);
  for (const f of fees) expect(money(f)).toBeLessThanOrEqual(1_000_000);
  // Next.js streams the page in: a hidden copy stays in the document for a moment.
  const chips = page.getByTestId('filter-chip').filter({ visible: true });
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

test('Location: a place on the map is searched round its own point', async ({ page }) => {
  const cors = {
    'access-control-allow-origin': 'http://localhost:3001',
    'access-control-allow-credentials': 'true',
  };
  await page.route(`${API}/search/places?*`, (r) =>
    r.fulfill({
      headers: cors,
      json: [{ id: 'ChIJ-demo-place', name: 'Kampala Road', area: 'Kampala', source: 'google' }],
    }),
  );
  await page.route(`${API}/search/places/point?*`, (r) =>
    r.fulfill({ headers: cors, json: { lat: 0.3136, lng: 32.5811, radiusKm: 4 } }),
  );
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  const box = dropdown(page.getByTestId('search-panel'), 'Location');
  await box.click();
  // The popular districts first; another spelling finds the district, and says that it is one.
  await expect(page.getByText('Popular districts')).toBeVisible();
  await page.getByPlaceholder('Type your town, village or district').fill('luwero');
  await expect(page.getByRole('option').first()).toHaveText('LuweeroDistrict');
  await page.getByPlaceholder('Type your town, village or district').fill('kampala ro');
  await expect(page.getByText('Google Maps')).toBeVisible();
  await page.getByRole('option', { name: 'Kampala Road · Kampala' }).click();
  await expect(page).toHaveURL(/where=kampala(\+|%20)road/);
  await expect(page).toHaveURL(/lat=0\.3136/);
  await expect(box).toContainText('Kampala Road');
  // Nothing that close: the nearest ones, and it says how far.
  await page.goto('/schools?where=lake%20middle&lat=-0.9&lng=32.9&radiusKm=2&sort=distance');
  await expect(page.getByTestId('wider')).toContainText(/within \d+ km of Lake Middle/);
  await cards(page);
  await page.goto('/schools?where=kampala%20road&lat=0.3136&lng=32.5811&radiusKm=4&sort=distance');
  // Taking the place away also takes its point away.
  await page.getByRole('button', { name: 'Remove filter: Kampala Road' }).click();
  await expect(page).not.toHaveURL(/lat=|where=/);
});

test('areas: Kampala shows its areas, one tap goes to one, and how far can be chosen', async ({ page }) => {
  await page.goto('/schools?district=kampala');
  const bar = page.getByTestId('area-bar');
  await expect(bar).toContainText('Where in Kampala?');
  const first = bar.getByRole('link').first();
  const n = Number(await first.locator('span').innerText());
  await first.click();
  await expect(page).toHaveURL(/where=/);
  await expect(page.getByTestId('result-count')).toHaveText(`(${n})`);
  await expect(bar).toContainText('How far from');
  await bar.getByRole('link', { name: '10 km', exact: true }).click();
  await expect(page).toHaveURL(/radiusKm=10/);
  await expect(bar.getByRole('link', { name: '10 km', exact: true })).toHaveAttribute('aria-current', 'true');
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
  const fees = [...one.results, ...two.results].map((r: { feesFrom: number | null }) => r.feesFrom);
  expect(fees.length).toBeGreaterThan(20);
  // Schools that have not given their fees come last.
  const last = (x: number | null) => x ?? Infinity;
  expect(fees.map(last)).toEqual(fees.map(last).sort((x, y) => (x === y ? 0 : x - y)));
  expect(fees[0]).not.toBeNull();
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
    // Schools with fees first, each part from near to far.
    const priced = await Promise.all(
      (await (await cards(page)).all()).map(async (c) =>
        /\d/.test((await c.getByTestId('fees-from').allInnerTexts()).join()),
      ),
    );
    expect(priced).toEqual([...priced].sort((a, b) => Number(b) - Number(a)));
    // "about 1 km" is a whole number, so it may stand up to half a km out of line.
    for (const [i, k] of km.entries())
      if (i && priced[i] === priced[i - 1]) expect(k).toBeGreaterThanOrEqual(km[i - 1]! - 1);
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

  // Compare is a pop-up only: the old page address opens it on the home page.
  await page.goto('/compare');
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('dialog', { name: 'Compare side by side' }).getByTestId('compare-col'),
  ).toHaveCount(3);
});

test('AT-10 nonsense query shows the empty state with suggestions', async ({ page }) => {
  await page.goto('/schools?q=zzqxw');
  const empty = page.locator('#main').getByTestId('empty-state');
  await expect(empty).toBeVisible();
  await expect(empty).toContainText('No schools for “zzqxw”');
  await expect(empty.getByRole('link').first()).toBeVisible();
});

/** Phones have only the Search button of the name box; wider screens also have the one beside the dropdowns. */
const searchButton = (page: Page) =>
  page.getByTestId(isPhone(page) ? 'hero-search' : 'search-panel').getByRole('button', { name: /^search$/i });

// The owner replaced the filter sheet with three dropdowns above the list (2026-12-10).
test('AT-11 phone: the dropdowns filter the list with no horizontal scroll', async ({ page }) => {
  test.skip(!isPhone(page), 'phone layout only');
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/schools');
  await cards(page);
  await page.waitForLoadState('networkidle');
  const panel = page.getByTestId('search-panel');
  await choose(page, 'Gender', 'Mixed');
  await expect(page).toHaveURL(/gender=MIXED/);
  await choose(page, 'Faith', 'Catholic');
  await expect(page).toHaveURL(/religion=CATHOLIC.*gender=MIXED/);
  await expect(dropdown(panel, 'Gender')).toContainText('Mixed');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('each category has its own search page; old /search links redirect', async ({ page }) => {
  await page.goto('/search?category=institutions&q=nursing');
  await expect(page).toHaveURL(/\/institutions\?q=nursing$/);
  await expect(page.getByTestId('search-heading').filter({ visible: true })).toHaveText(
    /Universities & institutes/i,
  );
  await page.goto('/materials');
  await expect(page.getByTestId('search-heading').filter({ visible: true })).toHaveText(/E-Learning/i);
});

test('section pages: searching on /schools/primary stays there', async ({ page }) => {
  await page.goto('/schools/primary');
  await expect(page.getByTestId('search-heading').filter({ visible: true })).toHaveText('Primary schools');
  await page.waitForLoadState('networkidle');
  const panel = page.getByTestId('search-panel');
  await expect(dropdown(panel, 'Level')).toContainText('Primary');
  await nameBox(page).fill('school');
  await searchButton(page).click();
  await expect(page).toHaveURL(/\/schools\/primary\?q=school$/);
  await page.waitForLoadState('networkidle');
  await choose(page, 'Boarding', 'Boarding');
  await expect(page).toHaveURL(/\/schools\/primary\?.*boarding=BOARDING/);
});

test('International schools: from the home page; a level keeps you there', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Or choose a type' })
    .getByRole('link', { name: /International/ })
    .click();
  await expect(page).toHaveURL(/\/schools\/international$/);
  await expect(page.getByTestId('search-heading').filter({ visible: true })).toHaveText(
    'International schools',
  );
  await page.waitForLoadState('networkidle');
  await choose(page, 'Level', 'Primary');
  await expect(page).toHaveURL(/\/schools\/international\?level=PRIMARY$/);
});

test('Filters: live count, sliders, chosen chips, and a close without applying changes nothing', async ({
  page,
}) => {
  test.skip(isPhone(page), 'phones have no Filters button');
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  const panel = page.getByTestId('search-panel');
  const dialog = page.getByRole('dialog', { name: 'Filters' });
  const show = dialog.getByRole('button', { name: /^Show \d+ schools?$/ });
  await panel.getByTestId('filters-button').click();

  const fees = dialog.getByRole('group', { name: 'Fees per term (UGX)' });
  await fees.getByRole('button', { name: 'Under 500,000' }).click();
  await expect(fees.getByLabel('Max')).toHaveValue('500,000');
  await expect(dialog.getByRole('list', { name: 'Chosen filters' })).toContainText('Up to UGX 500,000');
  // The slider is the same value: one step up.
  await fees.getByRole('slider', { name: /highest/ }).press('ArrowRight');
  await expect(fees.getByLabel('Max')).toHaveValue('550,000');

  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/schools$/);
  await panel.getByTestId('filters-button').click();
  await expect(fees.getByLabel('Max')).toHaveValue('');

  await fees.getByRole('button', { name: '500,000 to 1M' }).click();
  await expect(show).toBeVisible();
  await expect
    .poll(async () => {
      const api = await (
        await page.request.get(`${API}/search?category=schools&feesMin=500000&feesMax=1000000&preview=1`)
      ).json();
      return (await show.innerText()) === `Show ${api.total} ${api.total === 1 ? 'school' : 'schools'}`;
    })
    .toBe(true);
  await show.click();
  await expect(page).toHaveURL(/feesMin=500000/);
  await expect(page).toHaveURL(/feesMax=1000000/);
  await expect(dialog).toBeHidden();
});

test('a name search on the same page always finishes', async ({ page }) => {
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  for (const word of ['Primary', 'College', 'Nursery']) {
    await nameBox(page).fill(word);
    await searchButton(page).click();
    await expect(page).toHaveURL(new RegExp(`q=${word}`));
    await expect(searchButton(page)).toBeEnabled();
  }
});

test('searches while typing, keeps the letters and the focus', async ({ page }) => {
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  const name = nameBox(page);
  await name.pressSequentially('lak', { delay: 80 });
  await expect(page).toHaveURL(/\/schools\?q=lak$/);
  for (const t of await (await cards(page)).locator('h3').allInnerTexts()) expect(t).toMatch(/lak/i);
  await expect(name).toBeFocused();
  await name.pressSequentially('eview', { delay: 80 });
  await expect(page).toHaveURL(/\/schools\?q=lakeview$/);
  await expect(name).toHaveValue('lakeview');
  await name.fill('');
  await expect(page).toHaveURL(/\/schools$/);
});

test('home page: type a school name and press Search', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await nameBox(page).fill('Lakeview');
  // No jump while typing: only the button (or Enter) moves to the results.
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/\/$/);
  await page.getByTestId('hero-search').getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/\/schools\?q=Lakeview$/);
  await expect(page.getByTestId('result-card').first()).toContainText('Lakeview');
});

test('home page: the "Start here" tiles link to the four parts of the site', async ({ page }) => {
  await page.goto('/');
  const tiles = page.getByRole('region', { name: /Start\s*here/ });
  for (const href of ['/schools', '/institutions', '/materials', '/bursaries']) {
    await expect(tiles.locator(`li a[href="${href}"]`)).toBeVisible();
  }
});

test('two religions at once: tick both, the button counts, the list has both', async ({ page }) => {
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  const panel = page.getByTestId('search-panel');
  await dropdown(panel, 'Faith').click();
  const list = page.getByRole('listbox', { name: 'Faith' });
  const option = (name: string) => list.getByRole('option', { name, exact: true });
  await expect(page.getByText('You can tick more than one.')).toBeVisible();
  await expect(option('Any faith')).toHaveAttribute('aria-selected', 'true');
  await option('Catholic').click();
  await option('Muslim').click();
  await expect(option('Catholic')).toHaveAttribute('aria-selected', 'true');
  await expect(option('Muslim')).toHaveAttribute('aria-selected', 'true');
  await expect(option('Any faith')).toHaveAttribute('aria-selected', 'false');
  const count = async (religion: string) =>
    (
      (await (
        await page.request.get(`${API}/search?category=schools&religion=${religion}&preview=1`)
      ).json()) as { total: number }
    ).total;
  const both = await count('CATHOLIC,ISLAMIC');
  expect(both).toBe((await count('CATHOLIC')) + (await count('ISLAMIC')));
  await page.getByRole('button', { name: `Show ${both} schools` }).click();
  await expect(page).toHaveURL(/religion=CATHOLIC(,|%2C)ISLAMIC/);
  await expect(dropdown(panel, 'Faith')).toContainText('Catholic + 1 more');

  // Taking one away: a tap beside the list searches too.
  await dropdown(panel, 'Faith').click();
  await option('Catholic').click();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/religion=ISLAMIC$/);
});

test('Secondary ticks O-Level and A-Level, and Primary can be added', async ({ page }) => {
  await page.goto('/schools/secondary');
  await page.waitForLoadState('networkidle');
  const level = dropdown(page.getByTestId('search-panel'), 'Level');
  await expect(level).toContainText('Secondary');
  await level.click();
  const option = (name: string) => page.getByRole('option', { name, exact: true });
  for (const name of ['Secondary', 'O-Level (S1 to S4)', 'A-Level (S5 and S6)'])
    await expect(option(name)).toHaveAttribute('aria-selected', 'true');
  await option('Primary').click();
  await page.getByRole('button', { name: /^Show / }).click();
  await expect(page).toHaveURL(/level=PRIMARY(,|%2C)O_LEVEL(,|%2C)A_LEVEL/);
  await expect(level).toContainText('Primary + 1 more');
});

test('phones have an animated "Claim / List my school" button on the home page', async ({ page }) => {
  await page.goto('/');
  const button = page
    .locator('#main')
    .getByRole('link', { name: /^Claim \/ List my school/ })
    .first();
  if (!isPhone(page)) return expect(page.locator('.list-cta')).toBeHidden();
  await expect(button).toHaveAttribute('href', '/register?type=SCHOOL_ADMIN');
});

test('a dropdown opens right under its box, all of it on the screen', async ({ page }) => {
  test.skip(isPhone(page), 'phones open it as a panel');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/schools');
  await page.waitForLoadState('networkidle');
  const box = dropdown(page.getByTestId('search-panel'), 'Faith');
  await box.click();
  const show = page.getByRole('button', { name: /^Show [\d,]+ schools$/ });
  await expect(show).toBeInViewport({ ratio: 1 });
  const [b, l] = [await box.boundingBox(), await page.getByText('You can tick more than one.').boundingBox()];
  expect(l!.y).toBeGreaterThanOrEqual(b!.y + b!.height);
});

test('the search bar shows the exact schools with their place, also one that Google Maps names', async ({
  page,
}, info) => {
  const headers = {
    'access-control-allow-origin': 'http://localhost:3001',
    'access-control-allow-credentials': 'true',
  };
  await page.route(`${API}/search/suggest?*`, (r) =>
    r.fulfill({
      headers,
      json: [
        {
          type: 'school',
          label: 'Hill Primary',
          value: 'hill-a',
          href: '/schools/hill-a',
          hint: 'Naalya, Wakiso',
        },
        { type: 'school', label: 'Hill Primary', value: 'hill-b', href: '/schools/hill-b', hint: 'Tororo' },
      ],
    }),
  );
  await page.route(`${API}/search/places?*`, (r) =>
    r.fulfill({
      headers,
      json: [
        { id: '1', name: 'Hill Primary School', area: 'Kira', source: 'google', href: '/schools/hill-a' },
        { id: '2', name: 'Hill Junior School', area: 'Mbale', source: 'google', href: '/schools/hill-c' },
        { id: '3', name: 'Hill Road', area: 'Kampala', source: 'google' },
      ],
    }),
  );
  for (const path of ['/', '/schools']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await page.getByTestId('hero-search').getByRole('combobox').fill('hill');
    const rows = page.getByRole('listbox', { name: 'Suggestions' }).getByRole('option');
    // The same school from both sides is there once.
    await expect(rows).toHaveText([
      'Hill PrimaryNaalya, Wakiso',
      'Hill PrimaryTororo',
      'Hill Junior SchoolMbale',
      'Near Hill RoadKampala',
    ]);
  }
  await page.screenshot({ path: info.outputPath('suggest.png') });
  await page.getByRole('option', { name: /Hill Junior School/ }).click();
  await expect(page).toHaveURL(/\/schools\/hill-c$/);
});
