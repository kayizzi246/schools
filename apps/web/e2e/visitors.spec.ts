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
  await page.goto('/schools?q=secondry%20gulu');
  const empty = page.locator('#main').getByTestId('empty-state');
  await expect(empty).toContainText('No schools in Gulu yet');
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

test('saving without an account: sign up first, and the way back keeps the list', async ({ page }) => {
  await page.goto('/materials?q=maths');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  await expect(page).toHaveURL(/\/register\?next=%2Fmaterials%3Fq%3Dmaths/);
  expect(await page.evaluate(() => sessionStorage.getItem('save-after-login'))).toContain('MATERIAL');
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
