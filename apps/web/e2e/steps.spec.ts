import { expect, test, type Page } from '@playwright/test';

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** "Put your school online" (owner, 2027-01-02): every step opens as a pop-up on the same page. */
test('a new school fills in its steps in pop-ups, without leaving the page', async ({ page }, info) => {
  const phone = `07${String(Date.now()).slice(-8)}`;
  const post = async (path: string, data: object) => {
    const r = await page.request.post(`${API}${path}`, { data });
    expect(r.ok(), await r.text()).toBe(true);
  };
  if (info.project.name === 'phone') await page.setViewportSize({ width: 360, height: 740 });
  await post('/auth/register', {
    name: 'Steps Test',
    phone,
    email: '',
    password: 'Demo1234',
    role: 'SCHOOL_ADMIN',
  });
  await post('/manage/school', {
    name: `Steps Hill School ${Date.now()}`,
    districtSlug: 'wakiso',
    type: 'NURSERY_PRIMARY',
    category: 'MIXED_DAY_BOARDING',
    curriculum: 'UNEB_ONLY',
  });
  await page.goto('/dashboard/school');
  await page.getByRole('link', { name: 'Continue without a plan' }).click();
  await expect(page).toHaveURL(/\/dashboard\/school$/);

  const step = (name: string) =>
    page.locator('.step-tile').filter({ has: page.getByText(name, { exact: true }) });
  const popup = (name: string) => page.getByRole('dialog', { name, exact: true });
  const open = async (name: string) => {
    await step(name).click();
    await expect(popup(name)).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: info.outputPath(`step-${name.toLowerCase()}.png`) });
    expect(await fits(page)).toBe(true);
    const wide = await popup(name).evaluate((d) =>
      [...d.querySelectorAll('div')].some(
        (x) => getComputedStyle(x).overflowY === 'auto' && x.scrollWidth > x.clientWidth + 1,
      ),
    );
    expect(wide, `${name} does not scroll sideways`).toBe(false);
  };
  const done = async (name: string) => {
    await expect(popup(name)).toBeHidden();
    await expect(step(name)).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard\/school$/);
  };

  await expect(step('Logo')).toBeVisible();
  await expect(page.locator('.step-tile', { hasText: /licence/i })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('steps.png'), fullPage: true });

  await open('Logo');
  await popup('Logo').locator('input[type=file]').first().setInputFiles('public/icons/icon-512.png');
  await expect(popup('Logo').locator('img').first()).toBeVisible();
  await popup('Logo').getByRole('button', { name: 'Done' }).click();
  await done('Logo');

  await open('Photos');
  await page
    .getByLabel('Choose photos')
    .setInputFiles(['public/icons/icon-512.png', 'public/icons/maskable-512.png']);
  await expect(page.getByText('2 photos added.', { exact: false })).toBeVisible();
  await popup('Photos').getByRole('button', { name: 'Done' }).click();
  await expect(popup('Photos')).toBeHidden();

  // A wrong answer is said in the pop-up, which stays open.
  await open('Phone');
  await popup('Phone').getByLabel('Phone number').fill('12');
  await popup('Phone').getByRole('button', { name: 'Save' }).click();
  await expect(
    popup('Phone')
      .getByText(/phone number|valid/i)
      .last(),
  ).toBeVisible();
  await popup('Phone').getByLabel('Phone number').fill(phone);
  await popup('Phone').getByRole('button', { name: 'Save' }).click();
  await done('Phone');

  await open('Fees');
  await page.keyboard.press('Escape');
  await expect(popup('Fees')).toBeHidden();
  await open('Admissions');
  await popup('Admissions').getByRole('button', { name: 'Close' }).click();
  await expect(popup('Admissions')).toBeHidden();
  await open('Location');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: info.outputPath('step-map.png') });
  await popup('Location').getByRole('button', { name: 'Close' }).click();

  const saved = (await (await page.request.get(`${API}/manage/school`)).json()) as {
    profile: { phone: string | null };
  };
  expect(saved.profile.phone).toContain(phone.slice(1));
});
