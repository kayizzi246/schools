import { expect, test, type Page } from '@playwright/test';

/** The Compare pop-up with three schools. The API is answered here, so the layout is always tested with the same data. */
const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
const headers = {
  'access-control-allow-origin': 'http://localhost:3001',
  'access-control-allow-credentials': 'true',
};
const school = (id: string, name: string, rows: Record<string, unknown>) => ({
  id,
  slug: id,
  name,
  imageUrl: null,
  rows: {
    Levels: ['NURSERY'],
    'Day / boarding': 'DAY',
    Gender: 'MIXED',
    Curriculum: ['UNEB'],
    Religion: 'Anglican',
    District: 'Wakiso',
    Students: 420,
    Founded: 1998,
    'Usually replies in': 2880,
    ...rows,
  },
});
const schools = [
  school('a', 'Heritage Nursery School', {
    'Usually replies in': 300,
    'Fees from (per term)': 380000,
    'Highest fees (per term)': 380000,
    Religion: 'Non-denominational',
    Rating: 4.1,
    Reviews: 12,
    Facilities: [
      'Computer lab',
      'Library',
      'Swimming pool',
      'Sick bay',
      'Chapel / mosque',
      'Dormitories',
      'Music room',
    ],
  }),
  school('b', 'Hillcrest Nursery & Primary School', {
    'Fees from (per term)': 920000,
    'Highest fees (per term)': 1850000,
    Levels: ['NURSERY', 'PRIMARY'],
    Rating: 4.7,
    Reviews: 31,
    Facilities: [
      'Science labs',
      'Swimming pool',
      'Sick bay',
      'School bus',
      'Chapel / mosque',
      'Kitchen & dining',
      'Classrooms',
    ],
  }),
  school('c', 'Lakeview Nursery School', {
    'Fees from (per term)': 1480000,
    'Highest fees (per term)': 1480000,
    Religion: 'Seventh-day Adventist',
    Curriculum: ['UNEB', 'CAMBRIDGE'],
    Rating: 0,
    Reviews: 0,
    Facilities: [
      'Science labs',
      'Computer lab',
      'Library',
      'Swimming pool',
      'Sports field',
      'Sick bay',
      'School bus',
      'Chapel / mosque',
      'Music room',
      'Classrooms',
      'Dormitories',
      'Kitchen & dining',
      'School farm',
    ],
  }),
];

async function open(page: Page) {
  const json = (body: unknown, status = 200) => ({
    status,
    headers,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
  await page.route(`${API}/me`, (r) => r.fulfill(json({}, 401)));
  await page.route(`${API}/auth/refresh`, (r) => r.fulfill(json({}, 401)));
  await page.route(`${API}/auth/providers`, (r) => r.fulfill(json({ pass: false })));
  await page.route(`${API}/compare?*`, (r) => {
    const ids = new URL(r.request().url()).searchParams.get('ids')!.split(',');
    return r.fulfill(json(schools.filter((s) => ids.includes(s.id))));
  });
  await page.addInitScript(
    (items) => {
      if (!localStorage.getItem('edu-compare')) localStorage.setItem('edu-compare', JSON.stringify(items));
    },
    schools.map((s) => ({ id: s.id, name: s.name, category: 'schools' })),
  );
  await page.goto('/how-it-works#compare');
  const dialog = page.getByRole('dialog', { name: 'Compare side by side' });
  await expect(dialog.getByTestId('compare-col')).toHaveCount(3);
  return dialog;
}

for (const [width, height] of [
  [1366, 650],
  [1224, 876],
  [1024, 768],
] as const)
  test(`laptop ${width}x${height}: the whole comparison fits without scrolling`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'laptop layout only');
    await page.setViewportSize({ width, height });
    const dialog = await open(page);
    const list = dialog.getByRole('list', { name: 'Comparison' });
    const size = await list.evaluate((e) => ({
      y: e.scrollHeight - e.clientHeight,
      x: e.scrollWidth - e.clientWidth,
    }));
    expect(size.y).toBeLessThanOrEqual(1);
    expect(size.x).toBeLessThanOrEqual(1);
    for (const s of schools)
      await expect(dialog.getByRole('link', { name: `View ${s.name}` })).toBeInViewport({ ratio: 1 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/cmp-${width}.png` });
  });

test('best values are marked, and only the differences can be shown', async ({ page }) => {
  const dialog = await open(page);
  const cols = dialog.getByTestId('compare-col');
  await expect(cols.nth(0)).toContainText('Lowest');
  await expect(cols.nth(1)).toContainText('Top rated');
  await expect(cols.nth(1)).toContainText('540,000 more than the lowest');
  await expect(cols.nth(0)).toContainText('(fastest)');
  await expect(cols.nth(2)).toContainText('Most');
  // Six facilities by name, the special ones first; the rest behind "+7".
  await expect(cols.nth(2).getByRole('listitem')).toHaveCount(6);
  await expect(cols.nth(2).getByRole('listitem').filter({ hasText: 'School farm' })).toContainText(
    'only here',
  );
  await cols.nth(2).getByRole('button', { name: '+7 facilities' }).click();
  await expect(cols.nth(2).getByRole('listitem')).toHaveCount(13);
  await expect(cols.nth(0)).toContainText('Wakiso');
  await expect(cols.nth(0)).toContainText('Gender');
  await dialog.getByRole('switch').click();
  await expect(cols.nth(0)).not.toContainText('Gender');
  await expect(cols.nth(0)).toContainText('Religion');
  await dialog.getByRole('button', { name: 'Remove Lakeview Nursery School' }).click();
  await expect(cols).toHaveCount(2);
});

for (const [width, height] of [
  [390, 844],
  [360, 740],
] as const)
  test(`phone ${width}px: a carousel with one card at a time`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone layout only');
    await page.setViewportSize({ width, height });
    const dialog = await open(page);
    const cols = dialog.getByTestId('compare-col');
    const over = await cols.evaluateAll((l) => l.map((e) => e.scrollHeight - e.clientHeight));
    console.log(width, 'card overflow', over);
    // On a normal phone nothing scrolls inside a card; on a very small one the View button stays pinned.
    if (height > 800) expect(Math.max(...over)).toBeLessThanOrEqual(1);
    await expect(dialog.getByRole('link', { name: 'View Heritage Nursery School' })).toBeInViewport({
      ratio: 1,
    });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/cmp-${width}.png` });
    const tab = dialog.getByRole('button', { name: 'Show Lakeview Nursery School' });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-current', 'true');
    await expect(dialog.getByRole('link', { name: 'View Lakeview Nursery School' })).toBeInViewport({
      ratio: 1,
    });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
