import { expect, test, type Page } from '@playwright/test';

/** With SMS on, the page starts with the SMS code; these tests use the password. */
const withPassword = async (page: Page) => {
  const other = page.getByRole('button', { name: 'Password', exact: true });
  if (await other.isVisible()) await other.click();
};

/** The real login form (other specs log in through the API to stay under the 10/min login limit). */
test('login form signs a user in and returns them to the page they came from', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one form login per run is enough');
  await page.goto('/login?next=%2Fdashboard');
  await withPassword(page);
  await page.getByLabel(/^phone number\*?$/i).fill('+256700000004');
  await page.getByLabel(/^password\*?$/i).fill('Demo1234');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.waitForURL(/\/dashboard/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('wrong password shows an error and stays on the login page', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one form login per run is enough');
  await page.goto('/login');
  await withPassword(page);
  await page.getByLabel(/^phone number\*?$/i).fill('+256700000004');
  await page.getByLabel(/^password\*?$/i).fill('wrong-password');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: /./ }).last()).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
const newPhone = () => `07${String(Date.now()).slice(-8)}`;

test('a school signs up screen by screen and its page is saved as a draft', async ({ page }) => {
  const providers = (await (await page.request.get(`${API}/auth/providers`)).json()) as { sms?: boolean };
  test.skip(providers.sms !== false, 'needs SMS switched off (no code to type)');
  const school = `Test Hill School ${Date.now()}`;
  const next = page.getByRole('button', { name: 'Continue' });

  await page.goto('/register');
  await page.getByRole('button', { name: /^A school/ }).click();

  // The person first. Nothing filled in: the mistakes show here, and the screen stays.
  const create = page.getByRole('button', { name: 'Create my account' });
  await expect(page.getByRole('heading', { name: 'About you' })).toBeVisible();
  await create.click();
  await expect(page.getByText('Enter your name', { exact: true }).last()).toBeVisible();
  await page.getByLabel('Your name').fill('Amina Test');
  await page.getByLabel('Phone number').fill(newPhone());
  await page.getByLabel('Password', { exact: true }).fill('Demo1234');
  await create.click();

  await expect(page.getByRole('heading', { name: 'Your school' })).toBeVisible();
  // The account is made: no way back to the name and password.
  await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0);
  await page.getByLabel('School name').fill(school);
  // Typed, nothing picked from the list: the district is read from the words.
  await page.getByLabel('Location').fill('Kira, Wakiso');
  await next.click();

  // One tap goes on by itself.
  await page.getByText('Nursery & Primary', { exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Who comes to your school?' })).toBeVisible();
  // Back keeps the answers.
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('radio', { name: 'Nursery & Primary', exact: true })).toBeChecked();
  await next.click();
  await page.getByText('Mixed Day and Boarding', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Finish' }).click();

  await expect(page.getByRole('heading', { name: 'You are in, Amina' })).toBeVisible();
  await expect(page.getByText(`${school} is saved.`)).toBeVisible();
  const saved = (await (await page.request.get(`${API}/manage/school`)).json()) as {
    profile: { name: string; type: string; category: string; phone: string | null };
  };
  expect(saved.profile).toMatchObject({
    name: school,
    type: 'NURSERY_PRIMARY',
    category: 'MIXED_DAY_BOARDING',
  });
  // The person's own number is not made public.
  expect(saved.profile.phone).toBeFalsy();
});

test('sign up: a link that says who it is skips that screen, and log in keeps the way back', async ({
  page,
}) => {
  await page.goto('/register?type=SCHOOL_ADMIN&phone=0772000111&next=%2Fschools');
  // A school link does not ask what they run.
  await expect(page.getByRole('heading', { name: 'About you' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('link', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fschools/);
  await withPassword(page);
  await page.getByRole('button', { name: 'Use email' }).click();
  await expect(page.getByLabel(/^email\*?$/i)).toBeVisible();
});

test('sign up: a number that has an account continues with it', async ({ page }) => {
  await page.goto('/register?next=%2Fschools');
  await page.getByLabel('Your name').fill('Sarah Test');
  await page.getByLabel('Phone number').fill('0700000003');
  await expect(page.getByText('You already have an account')).toBeVisible();
  await page.getByRole('button', { name: 'Continue with your account' }).click();
  await expect(page).toHaveURL(/\/login\?phone=0700000003&next=%2Fschools/);
  await expect(page.getByRole('heading', { name: 'Continue with your account' })).toBeVisible();
  await withPassword(page);
  await expect(page.getByLabel(/^phone number\*?$/i)).toHaveValue('0700000003');
});

test('sign up: no "Parent or student" in the list; a parent who comes from a page goes straight on', async ({
  page,
}) => {
  await page.goto('/register');
  await expect(page.getByRole('button', { name: /^A school/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /parent or student/i })).toHaveCount(0);
  await page.goto('/register?next=%2Fschools');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0);
  // Pages of the dashboard belong to schools and teachers: ask.
  await page.goto('/register?next=%2Fdashboard');
  await expect(page.getByRole('button', { name: /^A school/ })).toBeVisible();
});
