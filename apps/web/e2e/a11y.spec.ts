import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { login } from './auth';

/** WCAG 2.1 AA checks (axe) on the main public and dashboard pages, desktop and phone. */
async function audit(page: Page, path: string) {
  await page.goto(path);
  // Not networkidle: some pages keep polling (offline check, compare). Wait for the page to settle instead.
  await page.waitForLoadState('load');
  await page.locator('main').first().waitFor();
  // Cards fade in one after the other: half-faded text would fail the contrast check.
  await page.waitForTimeout(1500);
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('.leaflet-container') // third-party map tiles
    .analyze();
  const summary = r.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help} — ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join(' | ')}`,
  );
  expect(summary, `${path}\n${summary.join('\n')}`).toEqual([]);
}

const PUBLIC = [
  '/',
  '/schools',
  '/districts',
  '/institutions',
  '/materials',
  '/for-schools',
  '/login',
  '/register',
  '/register?type=SCHOOL_ADMIN',
  '/offline',
  '/terms',
  '/privacy',
  '/refunds',
];

for (const path of PUBLIC) test(`a11y ${path}`, async ({ page }) => audit(page, path));

test('a11y profile pages', async ({ page, request }) => {
  const api = process.env.E2E_API_URL ?? 'http://localhost:4000';
  await login(page, '+256700000010'); // profiles need a pass; staff need none
  for (const category of ['schools', 'institutions', 'materials'] as const) {
    const r = (await (
      await request.get(`${api}/search?category=${category}&view=institutions&pageSize=1`)
    ).json()) as {
      results: { slug: string }[];
    };
    await audit(page, `/${category}/${r.results[0]!.slug}`);
  }
  await audit(page, '/programmes/certificate-in-nursing-lsu'); // from the demo data
});

test('a11y dashboards', async ({ page }) => {
  test.slow(); // three logins and eight pages
  await login(page, '+256700000003');
  await audit(page, '/dashboard/school');
  await audit(page, '/dashboard/school/enquiries');
  await audit(page, '/dashboard/school/plans');
  await audit(page, '/dashboard/school/photos');
  await login(page, '+256700000005');
  await audit(page, '/dashboard/institution');
  await audit(page, '/dashboard/institution/plans');
  await login(page, '+256700000010');
  await audit(page, '/dashboard/admin/queue');
  await audit(page, '/dashboard/admin/website');
  await audit(page, '/dashboard/admin/marketing');
});

for (const theme of ['light', 'dark'])
  test(`a11y super admin, ${theme}`, async ({ page }) => {
    test.slow();
    await login(page, '+256700000010');
    await page.addInitScript((t) => localStorage.setItem('dash-theme', t), theme);
    for (const path of [
      '/admin',
      '/admin/users',
      '/admin/schools',
      '/admin/schools/new',
      '/admin/institutions',
      '/admin/reports',
      '/provider',
    ])
      await audit(page, `/dashboard${path}`);
  });
