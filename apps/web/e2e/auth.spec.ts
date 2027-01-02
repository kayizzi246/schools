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

test('a school signs up: the plan and the payment right after the account, then the school', async ({
  page,
}, info) => {
  const providers = (await (await page.request.get(`${API}/auth/providers`)).json()) as { sms?: boolean };
  test.skip(providers.sms !== false, 'needs SMS switched off (no code to type)');
  const school = `Test Hill School ${Date.now()}`;
  const next = page.getByRole('button', { name: 'Continue' });

  await page.goto('/register');
  await page.getByRole('button', { name: /^No/ }).click();
  await page.getByRole('button', { name: /^A school/ }).click();

  // The person first. Nothing filled in: the mistakes show here, and the screen stays.
  const create = page.getByRole('button', { name: 'Create my account' });
  await expect(page.getByRole('heading', { name: 'Create a free account' })).toBeVisible();
  await create.click();
  await expect(page.getByText('Enter your name', { exact: true }).last()).toBeVisible();
  await page.getByLabel('Your name').fill('Amina Test');
  await page.getByLabel('Phone number').fill(newPhone());
  await page.getByLabel('Password', { exact: true }).fill('Demo1234');
  await create.click();

  // Right after the account (or its SMS code): the plans.
  await expect(page).toHaveURL(/\/register\/plan\?kind=school/);
  await expect(page.getByRole('heading', { name: 'Choose your plan' })).toBeVisible();
  await expect(page.getByText('2 of 5')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start free, choose later' })).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath('plan-step.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // A reload loses nothing.
  await page.reload();
  await page.getByRole('radio', { name: /Premium/ }).check();
  await expect(page.getByText('What’s included in Premium')).toBeVisible();
  await expect(page.getByText('Not included:')).toHaveCount(0);
  await page.getByRole('button', { name: /^Pay UGX/ }).click();
  await expect(page.getByRole('heading', { name: /^Pay UGX/ })).toBeVisible();
  await page
    .frameLocator('iframe[title="Pesapal payment"]')
    .getByRole('button', { name: /pay with mobile money/i })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Payment received' })).toBeVisible({ timeout: 20_000 });
  // They leave now and come back: not asked to pay again, on to the school.
  await page.goto('/register/plan?kind=school');

  await expect(page.getByRole('heading', { name: 'Your school' })).toBeVisible();
  await expect(page.getByText('3 of 5')).toBeVisible();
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
  await next.click();

  // Saved, and the plans do not come a second time.
  await expect(page).toHaveURL(/\/dashboard\/school$/);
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

  // What was paid before there was a school belongs to it now.
  const overview = (await (await page.request.get(`${API}/manage/school/overview`)).json()) as {
    waitingPlan: string | null;
  };
  expect(overview.waitingPlan).toBe('Premium');
  await page.goto('/register/plan?kind=school');
  await expect(page).toHaveURL(/\/dashboard\/school$/);
});

test('sign up: the plans can be skipped with one tap, and do not come back in the dashboard', async ({
  page,
}) => {
  const providers = (await (await page.request.get(`${API}/auth/providers`)).json()) as { sms?: boolean };
  test.skip(providers.sms !== false, 'needs SMS switched off (no code to type)');
  const ok = async (path: string, data: object) =>
    expect((await page.request.post(`${API}${path}`, { data })).ok()).toBe(true);
  await ok('/auth/register', {
    name: 'Brian Test',
    phone: newPhone(),
    email: '',
    password: 'Demo1234',
    role: 'SCHOOL_ADMIN',
  });
  // Premium was picked on the prices page: it is ticked.
  await page.goto('/register/plan?kind=school&plan=FEATURED');
  await expect(page.getByRole('radio', { name: /Premium/ })).toBeChecked();
  await page.getByRole('link', { name: 'Start free, choose later' }).click();
  await expect(page.getByRole('heading', { name: 'Your school' })).toBeVisible();
  const next = page.getByRole('button', { name: 'Continue' });
  await page.getByLabel('School name').fill(`Skip Hill School ${Date.now()}`);
  await page.getByLabel('Location').fill('Kira, Wakiso');
  await next.click();
  await page.getByText('Nursery & Primary', { exact: true }).first().click();
  await page.getByText('Mixed Day and Boarding', { exact: true }).first().click();
  await next.click();
  await expect(page).toHaveURL(/\/dashboard\/school$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(/\/dashboard\/school$/);
});

test('sign up: the plans without a login ask to log in first, and come back', async ({ page }) => {
  await page.goto('/register/plan?kind=school&plan=STANDARD');
  await expect(page).toHaveURL(/\/login\?next=%2Fregister%2Fplan%3Fkind%3Dschool%26plan%3DSTANDARD/);
});

test('sign up: a school that is not here yet is added, with the name that was typed', async ({ page }) => {
  await page.goto('/register?type=SCHOOL_ADMIN');
  await page.getByRole('button', { name: /^Yes/ }).click();
  await page.getByRole('searchbox', { name: 'Name of your school' }).fill('Qwxyzzy Primary School');
  await expect(page.getByRole('heading', { name: 'School not found' })).toBeVisible();
  await page.getByRole('button', { name: 'Add my school' }).click();
  await expect(page.getByRole('heading', { name: 'Create a free account' })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('signup'))).toContain('Qwxyzzy Primary School');
});

test('sign up: a school that is here opens with a code on its number', async ({ page }) => {
  const list = (await (await page.request.get(`${API}/search?category=schools`)).json()) as {
    results: { name: string }[];
  };
  const name = list.results[0]!.name;
  // The SMS part is answered here (SMS is off in these tests); the API has its own tests for it.
  const ref = 'a'.repeat(32);
  await page.route('**/auth/claim/numbers', (r) =>
    r.fulfill({ json: { sms: true, numbers: [{ ref, hint: '07•• ••• 456' }] } }),
  );
  await page.route('**/auth/claim/code', (r) => r.fulfill({ json: { ok: true } }));
  let sent: unknown;
  await page.route('**/auth/claim', (r) => {
    sent = r.request().postDataJSON();
    return r.fulfill({ status: 400, json: { message: 'Wrong code. 4 attempt(s) left.' } });
  });
  await page.goto('/register');
  await page.getByRole('button', { name: /^Yes/ }).click();
  await page.getByRole('searchbox').fill(name);
  await page.getByRole('button', { name }).first().click();
  await expect(page.getByRole('heading', { name: 'Which number is yours?' })).toBeVisible();
  await page.getByRole('button', { name: /ending in 456/ }).click();
  await page.getByLabel('Code').fill('123456');
  await page.getByLabel('Your name').fill('Grace Test');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Wrong code' })).toBeVisible();
  expect(sent).toMatchObject({ kind: 'school', ref, code: '123456', name: 'Grace Test' });
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { name: 'Which number is yours?' })).toBeVisible();
});

test('sign up: a link that says who it is skips that screen, and log in keeps the way back', async ({
  page,
}) => {
  await page.goto('/register?type=SCHOOL_ADMIN&phone=0772000111&next=%2Fschools');
  await expect(page.getByRole('heading', { name: 'Is your school already here?' })).toBeVisible();
  // A school link does not ask what they run.
  await page.getByRole('button', { name: /^No/ }).click();
  await expect(page.getByRole('heading', { name: 'Create a free account' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { name: 'Is your school already here?' })).toBeVisible();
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
  await page.getByRole('button', { name: /^No/ }).click();
  await expect(page.getByRole('button', { name: /^A school/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /parent or student/i })).toHaveCount(0);
  await page.goto('/register?next=%2Fschools');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0);
  // Pages of the dashboard belong to schools and teachers: ask.
  await page.goto('/register?next=%2Fdashboard');
  await page.getByRole('button', { name: /^No/ }).click();
  await expect(page.getByRole('button', { name: /^A school/ })).toBeVisible();
});

test('prices: the plan that was picked goes along through the sign-up', async ({ page }) => {
  await page.goto('/for-schools');
  await page.getByRole('link', { name: 'Choose Premium' }).click();
  await expect(page).toHaveURL(/type=SCHOOL_ADMIN&plan=FEATURED/);
  await expect(page.getByText('You chose Premium. You pay after a few details.')).toBeVisible();
  // Universities have prices of their own.
  await page.goto('/for-schools');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'University or college' }).click();
  await expect(page.getByRole('link', { name: 'Choose Standard' })).toHaveAttribute(
    'href',
    '/register?type=INSTITUTION_ADMIN&plan=STANDARD',
  );
});
