import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { login } from './auth';

/** "Apply online" on a school page: three steps, a check before sending, and the school receives it. */
const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
const SCHOOL = 'Lakeview Nursery School';

async function schoolPath(page: Page) {
  const r = await page.request.get(`${API}/search?category=schools&q=${encodeURIComponent(SCHOOL)}`);
  const { results } = (await r.json()) as { results: { slug: string; name: string }[] };
  return `/schools/${results.find((x) => x.name === SCHOOL)!.slug}`;
}

test('a parent applies in three steps and the school receives it', async ({ page }) => {
  const child = `Test Child ${Date.now()}`;
  await login(page, '+256700000001');
  await page.goto(`${await schoolPath(page)}#apply`);
  const popup = page.getByRole('dialog');
  await expect(popup.getByRole('heading', { name: 'Who is the child?' })).toBeVisible();

  // Step 1: the name is needed, and half a date of birth is refused.
  await popup.getByRole('button', { name: 'Continue' }).click();
  await expect(popup.getByText('Enter the child’s full name')).toBeVisible();
  await popup.getByLabel(/full name/).fill(child);
  const pick = async (field: string, option: string) => {
    await popup.getByRole('combobox', { name: field }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
  };
  await pick('Day of birth', '4');
  await popup.getByRole('button', { name: 'Continue' }).click();
  await expect(popup.getByText(/Choose a real day/)).toBeVisible();
  await pick('Month of birth', 'March');
  await pick('Year of birth', '2021');
  await expect(popup.getByText(/years old/)).toBeVisible();
  await popup.getByText('Girl', { exact: true }).click();
  const axe = await new AxeBuilder({ page }).include('dialog').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
  await popup.getByRole('button', { name: 'Continue' }).click();

  // Step 2: a class must be chosen. Closing the page keeps what was typed.
  await expect(popup.getByRole('heading', { name: 'Which class?' })).toBeVisible();
  await popup.getByRole('button', { name: 'Continue' }).click();
  await expect(popup.getByText('Choose a class')).toBeVisible();
  await popup.getByText('Baby Class', { exact: true }).click();
  await page.reload();
  await page.getByRole('link', { name: 'Apply online' }).click();
  await expect(popup.getByLabel(/full name/)).toHaveValue(child);
  await popup.getByRole('button', { name: 'Continue' }).click();
  await popup.getByRole('button', { name: 'Continue' }).click();

  // Step 3: check and send.
  await expect(popup.getByRole('heading', { name: 'Check and send' })).toBeVisible();
  await expect(popup.getByText(child)).toBeVisible();
  await expect(popup.getByText('4 March 2021')).toBeVisible();
  await popup.getByRole('button', { name: 'Send application' }).click();
  await expect(popup.getByRole('heading', { name: 'Application sent' })).toBeVisible();

  await login(page, '+256700000003');
  const list = (await (await page.request.get(`${API}/applications/school`)).json()) as {
    items: { childName: string; childDob: string; classLabel: string; childGender: string }[];
  };
  expect(list.items.find((a) => a.childName === child)).toMatchObject({
    childDob: '2021-03-04',
    classLabel: 'Baby Class',
    childGender: 'FEMALE',
  });
});

test('not logged in: the phone number in a pop-up, over the form', async ({ page }) => {
  await page.goto(await schoolPath(page));
  await page.getByRole('link', { name: 'Apply online' }).click();
  await page.getByRole('button', { name: 'Use my phone number' }).click();
  const ask = page.getByRole('dialog', { name: 'Enter your phone number' });
  await expect(ask.getByLabel('Phone number')).toBeVisible();
  // Closing it leaves the form open.
  await ask.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'Use my phone number' })).toBeVisible();
});

test('phones: Apply is in the bar at the bottom of a school page and opens the form', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await login(page, '+256700000001');
  await page.goto(await schoolPath(page));
  await page.waitForLoadState('networkidle');
  const apply = page
    .getByRole('navigation', { name: 'Contact the school' })
    .getByRole('link', { name: 'Apply' });
  const popup = page.getByRole('dialog');
  // Twice: closing the form must not leave the button dead.
  for (let i = 0; i < 2; i++) {
    await apply.click();
    await expect(popup.getByRole('heading', { name: 'Who is the child?' })).toBeVisible();
    await popup.getByRole('button', { name: 'Close' }).click();
    await expect(popup).toBeHidden();
  }
});
