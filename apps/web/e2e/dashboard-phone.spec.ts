import { expect, test, type Page } from '@playwright/test';
import { login } from './auth';

/** The dashboards on a phone (owner, 2026-12-29: "super responsive on mobile"). */
test.use({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });

const ROLES = [
  {
    who: 'school',
    phone: '+256700000003',
    pages: [
      '/dashboard/school',
      '/dashboard/school/fees',
      '/dashboard/school/staff',
      '/dashboard/school/plans',
    ],
    tabs: ['Home', 'Messages', 'Photos', 'Fees'],
  },
  {
    who: 'institution',
    phone: '+256700000005',
    pages: ['/dashboard/institution', '/dashboard/institution/programmes'],
    tabs: ['Home', 'Messages', 'Photos', 'Courses'],
  },
  {
    who: 'super admin',
    phone: '+256700000010',
    pages: [
      '/dashboard/admin',
      '/dashboard/admin/queue',
      '/dashboard/admin/featured',
      '/dashboard/admin/audit',
    ],
    tabs: ['Home', 'Approve', 'Schools', 'SMS'],
  },
];

/** Nothing to push sideways: not the page, and no table inside it. */
async function fits(page: Page) {
  return page.evaluate(() => ({
    page: document.documentElement.scrollWidth - innerWidth,
    tables: [...document.querySelectorAll('.dash-table')].filter((t) => t.scrollWidth > t.clientWidth + 1)
      .length,
  }));
}

for (const { who, phone, pages, tabs } of ROLES)
  test(`${who}: the main pages are at the bottom and nothing goes sideways`, async ({ page }) => {
    await login(page, phone);
    for (const url of pages) {
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await fits(page), url).toEqual({ page: 0, tables: 0 });
    }
    const nav = page.getByRole('navigation', { name: 'Main pages' });
    for (const name of tabs) {
      const box = (await nav.getByRole('link', { name: new RegExp(`${name}$`) }).boundingBox())!;
      expect(box.height, name).toBeGreaterThanOrEqual(44);
      expect(box.y + box.height, name).toBeLessThanOrEqual(740);
    }
    await nav.getByRole('link', { name: 'Home' }).click();
    await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    await nav.getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
