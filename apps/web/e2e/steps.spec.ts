import { expect, test, type Page } from '@playwright/test';

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** "Put your school online" (owner, 2027-01-02): every step opens as a pop-up on the same page. */
test('a new school fills in its steps in pop-ups, without leaving the page', async ({ page }, info) => {
  test.setTimeout(150_000);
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
    page.getByRole('list', { name: 'Your page' }).getByRole('button', {
      name: new RegExp(`^${name}(, done|, in a higher plan)?$`),
    });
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
    // It stays, ticked, so it can be changed.
    await expect(step(name)).toHaveAccessibleName(`${name}, done`);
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

  // A list to choose from, things to tick, and what was answered at sign-up.
  await open('Faith');
  await popup('Faith').getByRole('combobox').click();
  await page.getByRole('option', { name: 'Catholic', exact: true }).click();
  await popup('Faith').getByRole('button', { name: 'Save' }).click();
  await done('Faith');
  await open('Facilities');
  await popup('Facilities')
    .locator('label')
    .filter({ has: page.getByRole('checkbox') })
    .first()
    .click();
  await popup('Facilities').getByRole('button', { name: 'Save' }).click();
  await done('Facilities');
  await open('Staff');
  await popup('Staff').getByLabel('Name').fill('Grace Head');
  await popup('Staff').getByLabel('Role').fill('Head teacher');
  await popup('Staff').getByRole('button', { name: 'Save personnel' }).click();
  await done('Staff');
  await open('UNEB ranking');
  await popup('UNEB ranking').getByLabel('UNEB ranking').fill('3rd in Wakiso');
  await popup('UNEB ranking').getByRole('button', { name: 'Save' }).click();
  await done('UNEB ranking');

  // Every other step opens its own form; what the free plan does not have shows the plan that has it.
  const rest = ['Email', 'Website', 'Address', 'Ownership', 'More phones', 'Bursaries', 'Bursary offers'];
  rest.push(
    'UNEB number',
    'Activities & games',
    'Name',
    'Type',
    'Category',
    'Curriculum',
    'District',
    'Country',
  );
  for (const name of rest) {
    await open(name);
    await expect(
      popup(name)
        .getByRole('button', { name: /^(Save|Done|Add)/ })
        .first(),
    ).toBeVisible();
    await popup(name).getByRole('button', { name: 'Close' }).click();
    await expect(popup(name)).toBeHidden();
  }
  for (const name of ['Subjects', 'UNEB results', 'WhatsApp', 'Video', 'Flier']) {
    await open(name);
    await expect(popup(name).getByRole('link', { name: /^Get (Standard|Premium)$/ })).toBeVisible();
    await popup(name).getByRole('button', { name: 'Close' }).click();
  }
  await page.screenshot({ path: info.outputPath('steps-after.png') });
  // No name runs under its mark or out of its box.
  const tight = await page
    .locator('.step-tile')
    .evaluateAll((tiles) =>
      tiles
        .filter((t) => [t, ...t.children].some((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 0))
        .map((t) => t.textContent),
    );
  expect(tight).toEqual([]);
  // One font in the dashboard, pop-ups too (owner, 2027-01-02).
  const fonts = await page.evaluate(() => [
    ...new Set(
      [...document.querySelectorAll('body *')].map((e) => getComputedStyle(e).fontFamily.split(',')[0] ?? ''),
    ),
  ]);
  expect(fonts.filter((f) => !/geist/i.test(f))).toEqual([]);

  const saved = (await (await page.request.get(`${API}/manage/school`)).json()) as {
    profile: { phone: string | null; religion: string; name: string; unebRanking: string };
  };
  expect(saved.profile.phone).toContain(phone.slice(1));
  expect(saved.profile).toMatchObject({ religion: 'CATHOLIC', unebRanking: '3rd in Wakiso' });
  expect(saved.profile.name).toMatch(/^Steps Hill School/);
});
