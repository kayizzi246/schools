import { expect, test, type Page } from '@playwright/test';
import { login } from './auth';

/** Logs the demo school in with a new message in its inbox: tests that answer one would use up the demo messages. */
async function loginWithMessage(page: Page) {
  const api = process.env.E2E_API_URL ?? 'http://localhost:4000';
  await login(page, '+256700000003');
  const me = (await (await page.request.get(`${api}/me`)).json()) as {
    memberships: { school: { id: string } | null }[];
  };
  await login(page, '+256700000001'); // a parent
  const sent = await page.request.post(`${api}/enquiries`, {
    data: { schoolId: me.memberships[0]!.school!.id, message: 'Do you have a place in Baby Class?' },
  });
  expect(sent.status(), await sent.text()).toBe(201);
  await login(page, '+256700000003');
}

/** Phase 4: every role reaches its dashboard and the key screens render with data. */
test('school owner sees overview, enquiries and fees', async ({ page }) => {
  await login(page, '+256700000003');
  await page.goto('/dashboard/school');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/dashboard/school/enquiries');
  await expect(page.getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /reply on whatsapp/i }).first()).toBeVisible();
  await page.goto('/dashboard/school/fees');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/fees/i);
});

/** The school form has the fields and lists of the owner's Access form, and nothing from before (2026-12-28). */
test('school details: every field of the form, its lists, and saving', async ({ page }) => {
  await login(page, '+256700000003');
  await page.goto('/dashboard/school/profile');
  const form = page.locator('form').filter({ has: page.getByLabel('School name') });
  for (const name of [
    'Type',
    'Category',
    'Faith',
    'Curriculum',
    'District',
    'Ownership',
    'Country',
    'Bursaries',
    'UNEB centre number',
    'UNEB ranking',
    'School email',
    'School website',
    'Head teacher’s phone',
    'Bursar’s phone',
    'Director’s phone',
    'Address',
  ])
    await expect(form.getByLabel(name, { exact: true }).first(), name).toBeVisible();
  // O-Level, A-Level and vocational each have a box of their own.
  const aLevel = form.getByRole('region', { name: 'A-Level', exact: true });
  // The demo school is a nursery: no A-Level box, until it is a secondary school.
  const type = form.getByLabel('Type', { exact: true });
  const was = (await type.textContent())!.trim();
  await expect(aLevel).toHaveCount(0);
  await type.click();
  await page.getByRole('option', { name: 'Secondary School', exact: true }).click();
  // Sciences and Arts each have a box (owner, 2026-12-29).
  await expect(
    aLevel.getByRole('region', { name: 'Sciences' }).getByLabel('Sciences combinations'),
  ).toBeVisible();
  await expect(aLevel.getByRole('region', { name: 'Arts' }).getByLabel('Arts combinations')).toBeVisible();
  // The type is asked only while there are no combinations, so the two can never say different things.
  await expect(aLevel.getByLabel('A-Level combination type')).toBeVisible();
  await aLevel.getByRole('button', { name: '+ PCM' }).click();
  await expect(aLevel.getByLabel('A-Level combination type')).toHaveCount(0);
  await aLevel.getByRole('button', { name: 'Remove PCM' }).click();
  await expect(aLevel.getByLabel('A-Level combination type')).toBeVisible();
  await expect(aLevel.getByLabel(/O-Level|Vocational/)).toHaveCount(0);
  await expect(
    form.getByRole('region', { name: 'Vocational' }).getByLabel('Vocational subjects'),
  ).toBeVisible();
  await expect(page.getByText('School ID')).toHaveCount(0);
  for (const old of ['About', 'Year founded', 'Number of students', 'Registration number', 'UNEB centre'])
    await expect(form.getByLabel(old, { exact: true })).toHaveCount(0);

  await form.getByLabel('Type', { exact: true }).click();
  await expect(page.getByRole('option').filter({ hasNotText: 'Choose' })).toHaveCount(14);
  await page.getByRole('option', { name: was, exact: true }).click();

  const note = form.getByLabel('Bursaries', { exact: true });
  const before = await note.inputValue();
  // New each time: a run that stopped half-way may have left its text here.
  const words = 'Half bursaries for girls ' + Date.now();
  await note.fill(words);
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByText('Saved. Changes are live.')).toBeVisible();
  await page.reload();
  await expect(note).toHaveValue(words);
  await note.fill(before);
  await page.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByText('Saved. Changes are live.')).toBeVisible();
});

/** The super admin has every page of a school's own dashboard (owner, 2026-12-28). */
test('super admin finds a school and edits everything on it', async ({ page }) => {
  test.slow();
  await login(page, '+256700000010');
  await page.goto('/dashboard/admin/schools');
  await page.getByLabel('Search schools').fill('a');
  await expect(page).toHaveURL(/q=a/);
  const edit = page.getByRole('list', { name: 'Schools' }).getByRole('link', { name: /^Edit / });
  await expect(edit.first()).toBeVisible();
  await edit.first().click();
  await expect(page).toHaveURL(/admin\/schools\/[^/]+\/profile/);
  // Everything that is filled in is on one page (owner, 2026-12-29).
  await expect(page.getByRole('heading', { level: 1, name: 'School information' })).toBeVisible();
  for (const part of [
    'Profile',
    'Photos & documents',
    'School fees',
    'Admissions',
    'UNEB performance',
    'Co-curricular activities',
    'School personnel',
    'Bursaries',
  ])
    await expect(
      page.getByRole('heading', { level: 2, name: part, exact: true }).first(),
      part,
    ).toBeVisible();
  await expect(page.getByRole('group', { name: /^Facilities/ })).toBeVisible();
  // No plan is needed for any of it.
  await expect(page.getByTestId('upgrade-card')).toHaveCount(0);
  const root = new URL(page.url()).pathname.replace(/\/profile$/, '');
  for (const [path, heading] of [
    ['', /./],
    ['/photos', /school information/i],
    ['/bursaries', /school information/i],
    ['/enquiries', /messages/i],
    ['/applications', /applications/i],
    ['/staff', /staff/i],
    ['/plans', /plans/i],
    ['/analytics', /./],
  ] as const) {
    await page.goto(root + path);
    await expect(page.getByRole('region', { name: 'School', exact: true }).first(), path).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 }), path).toContainText(heading);
    await expect(page.getByText(/create your school listing|sent for review|could not load/i)).toHaveCount(0);
    // Links stay inside this school, never the "my school" pages.
    await expect(page.locator('main a[href^="/dashboard/school"]'), path).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThan(
      2,
    );
  }
  await page.goto(root + '/fees');
  await expect(page.getByRole('button', { name: 'Save fees' })).toBeVisible();
});

test('super admin edits a university on one page', async ({ page }) => {
  test.slow();
  await login(page, '+256700000010');
  await page.goto('/dashboard/admin/institutions');
  await page
    .getByRole('list', { name: 'Institutions' })
    .getByRole('link', { name: /^Edit / })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'All information' })).toBeVisible();
  for (const part of ['Profile', 'Photos & documents', 'Programmes', 'Campuses', 'Bursaries'])
    await expect(
      page.getByRole('heading', { level: 2, name: part, exact: true }).first(),
      part,
    ).toBeVisible();
  const root = new URL(page.url()).pathname.replace(/\/profile$/, '');
  for (const path of ['', '/enquiries', '/staff', '/plans', '/analytics', '/programmes/import']) {
    await page.goto(root + path);
    await expect(page.getByRole('region', { name: 'Institution', exact: true }), path).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 }), path).toBeVisible();
    await expect(page.locator('main a[href^="/dashboard/institution"]'), path).toHaveCount(0);
    await expect(page.getByText(/create your institution listing|could not load/i)).toHaveCount(0);
  }
});

test('super admin deletes a school, after one more question', async ({ page }, info) => {
  await login(page, '+256700000010');
  // A school of its own each time, so no demo school is lost.
  const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
  const { districts } = (await (await page.request.get(`${API}/lists`)).json()) as {
    districts: { slug: string }[];
  };
  const name = `Delete Me ${info.project.name} ${Date.now()}`;
  const made = await page.request.post(`${API}/admin/schools`, {
    data: {
      name,
      districtSlug: districts[0]!.slug,
      levels: ['PRIMARY'],
      boardingType: 'DAY',
      gender: 'MIXED',
      curricula: ['UNEB'],
      fees: [],
      feeYear: 2026,
    },
  });
  expect(made.status(), await made.text()).toBe(201);

  await page.goto(`/dashboard/admin/schools?q=${encodeURIComponent(name)}`);
  const bin = page.getByRole('button', { name: `Delete ${name}` });
  await bin.click();
  const ask = page.getByRole('dialog', { name: 'Delete this school?' });
  await expect(ask).toContainText(name);
  await ask.getByRole('button', { name: 'Keep it' }).click();
  await expect(ask).toHaveCount(0);
  await expect(bin).toBeVisible();
  await bin.click();
  await ask.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No school matches.')).toBeVisible();
  await expect(ask).toHaveCount(0);
});

test('super admin deletes an institution, after one more question', async ({ page }, info) => {
  await login(page, '+256700000010');
  // One of its own each time, so no demo institution is lost.
  const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
  const { districts } = (await (await page.request.get(`${API}/lists`)).json()) as {
    districts: { slug: string }[];
  };
  const name = `Delete College ${info.project.name} ${Date.now()}`;
  const made = await page.request.post(`${API}/admin/institutions`, {
    data: { name, districtSlug: districts[0]!.slug, type: 'COLLEGE' },
  });
  expect(made.status(), await made.text()).toBe(201);

  await page.goto(`/dashboard/admin/institutions?q=${encodeURIComponent(name)}`);
  const bin = page.getByRole('button', { name: `Delete ${name}` });
  await bin.click();
  const ask = page.getByRole('dialog', { name: 'Delete this institution?' });
  await expect(ask).toContainText(name);
  await ask.getByRole('button', { name: 'Keep it' }).click();
  await expect(ask).toHaveCount(0);
  await bin.click();
  await ask.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No institution matches.')).toBeVisible();
  await expect(ask).toHaveCount(0);
});

test('institution owner manages programmes', async ({ page }) => {
  await login(page, '+256700000005');
  await page.goto('/dashboard/institution/programmes');
  await expect(page.getByRole('heading', { name: 'Programmes', exact: true })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('link', { name: /import from excel/i }).click();
  await expect(page.getByRole('heading', { name: 'Import programmes' })).toBeVisible();
});

test('only the super admin sells e-learning: E-learning page and upload form', async ({ page }) => {
  await login(page, '+256700000010');
  await page.goto('/dashboard/provider');
  await expect(page.getByRole('heading', { name: 'E-learning' })).toBeVisible();
  await expect(page.getByText('Money in this month').first()).toBeVisible();
  await page.goto('/dashboard/provider/materials/new');
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
});

test('admin adds schools: Add a school and Upload open from the overview', async ({ page }) => {
  await login(page, '+256700000010');
  await page.goto('/dashboard/admin');
  await page
    .getByRole('navigation', { name: 'Shortcuts' })
    .getByRole('link', { name: 'Upload', exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Upload', exact: true })).toBeVisible();
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Excel template' }).click();
  expect((await file).suggestedFilename()).toBe('schools-template.xlsx');
  // The owner's Access file (a made-up one): what it would add, in numbers. Nothing is saved here.
  await page.locator('input[type=file]').setInputFiles('../api/test/fixtures/schools.accdb');
  await expect(page.getByRole('button', { name: 'Put on the site' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('1 left out')).toBeVisible();
  await page.goto('/dashboard/admin/schools/new');
  await expect(page.getByRole('heading', { name: 'Add a school' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save and go live' })).toBeVisible();

  // Fees come before the bursaries.
  expect(
    (await page.locator('[data-form-section] h2').allTextContents()).map((t) => t.trim()).slice(0, 3),
  ).toEqual(['School', 'School fees structure', 'Bursaries & UNEB']);
  // Fees: class, day and boarding; the classes follow the type.
  const pick = async (field: string, option: string) => {
    await page.getByLabel(field, { exact: true }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
  };
  await expect(page.getByLabel('Class, row 1')).toBeDisabled();
  await pick('Type', 'Primary School');
  await expect(page.getByLabel(/^Class, row/)).toHaveCount(7);
  await expect(page.getByLabel('Day fees, P1')).toBeVisible();
  // A primary school is not asked about A-Level.
  await expect(page.getByRole('region', { name: 'A-Level', exact: true })).toHaveCount(0);
  await page.getByLabel('Boarding fees, P7').fill('900000');
  await expect(page.getByLabel('Boarding fees, P7')).toHaveValue('900,000');
  await page.getByRole('button', { name: 'Remove P1', exact: true }).click();
  await page.getByLabel('Class, row 1').click();
  await expect(page.getByRole('option', { name: 'P1', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: 'P3', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
});

test('moderator works the queue but cannot open super-admin pages', async ({ page }) => {
  await login(page, '+256700000009');
  await page.goto('/dashboard/admin/queue');
  await expect(page.getByRole('heading', { name: 'Review queue' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Payouts' })).toHaveCount(0);
  await page.goto('/dashboard/admin/payouts');
  await expect(
    page
      .getByRole('alert')
      .or(page.getByText(/not allowed|permission|forbidden/i))
      .first(),
  ).toBeVisible();
});

test('super admin downloads all schools with their phone numbers, from the home page and the list', async ({
  page,
}, info) => {
  await login(page, '+256700000010');
  for (const path of ['/dashboard/admin', '/dashboard/admin/schools']) {
    await page.goto(path);
    const button = page.getByRole('button', { name: 'Schools & numbers' });
    await expect(button).toBeVisible();
    await page.screenshot({ path: info.outputPath(`${path.split('/').pop()}.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
    expect(file.suggestedFilename()).toMatch(/^school-numbers-.*\.xlsx$/);
  }
});

test('super admin sees reports and commission settings', async ({ page }) => {
  await login(page, '+256700000010');
  await page.goto('/dashboard/admin/plans');
  await expect(page.getByLabel(/commission on paid materials/i)).toHaveValue(/\d+/);
  await page.goto('/dashboard/admin/reports');
  await expect(page.getByRole('button', { name: 'CSV' }).first()).toBeVisible();
});

test('dashboard works at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await login(page, '+256700000003');
  await page.goto('/dashboard/school/enquiries');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('school owner sees the week, plans, and edits a photo in its pop-up', async ({ page }) => {
  await login(page, '+256700000003');
  await page.goto('/dashboard/school/analytics');
  await expect(page.getByRole('heading', { name: 'Your week' })).toBeVisible();

  await page.goto('/dashboard/school/plans');
  for (const name of ['Basic', 'Standard', 'Premium'])
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();

  await page.goto('/dashboard/school/photos');
  const first = page.getByRole('button', { name: /edit photo 1:/i });
  const popup = page.getByRole('dialog');
  const setCaption = async (text: string) => {
    await first.click();
    const field = popup.getByLabel('Caption');
    const before = await field.inputValue();
    await field.fill(text);
    await popup.getByRole('button', { name: 'Save' }).click();
    await expect(popup).toBeHidden();
    return before;
  };
  const before = await setCaption('Caption from the test');
  await expect(first).toContainText('Caption from the test');
  await setCaption(before);
  await expect(first).not.toContainText('Caption from the test');

  // Moving a photo later and back keeps the order.
  await first.click();
  await popup.getByRole('button', { name: 'Later' }).click();
  await expect(popup.getByRole('heading', { name: /^Photo 2 of/ })).toBeVisible();
  await popup.getByRole('button', { name: 'Earlier' }).click();
  await expect(popup.getByRole('heading', { name: /^Photo 1 of/ })).toBeVisible();
});

test('a lead moves to the next step with one tap', async ({ page }) => {
  await loginWithMessage(page);
  await page.goto('/dashboard/school/enquiries');
  const next = page.getByRole('button', { name: 'I have replied' });
  await expect(next.first()).toBeVisible();
  const replied = page.getByRole('link', { name: /^Replied/ });
  const count = async () => Number(await replied.locator('.sr-only').innerText());
  const before = await count();
  await next.first().click();
  await expect.poll(count).toBe(before + 1);
});

test('messages as a board: the arrow moves a card to the next step', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1024, 'the board needs a wide screen');
  await loginWithMessage(page);
  await page.goto('/dashboard/school/enquiries');
  await page.getByRole('button', { name: 'Board', exact: true }).click();
  const column = (name: string) => page.getByRole('list', { name, exact: true });
  await expect(column('New').getByRole('listitem').first()).toBeVisible(); // loaded, so the count is right
  const replied = await column('Replied').getByRole('listitem').count();
  await column('New')
    .getByRole('button', { name: /^Move .+ to Replied$/ })
    .first()
    .click();
  await expect(column('Replied').getByRole('listitem')).toHaveCount(replied + 1);
});

test('dashboard home: activity by number and days, and a day in the calendar', async ({ page }) => {
  await login(page, '+256700000003');
  // The home page says what to do; the charts are on "My numbers".
  await page.goto('/dashboard/school');
  const todo = page.getByRole('navigation', { name: 'Shortcuts' }).getByRole('link');
  await expect(todo).toHaveText([/^Messages/, 'Photos', 'School fees', 'School details']);
  await page.goto('/dashboard/school/analytics');
  const activity = page.getByRole('region', { name: 'Activity' });
  await expect(activity.getByRole('button', { name: /^Page views/ })).toHaveAttribute('aria-pressed', 'true');
  await activity.getByRole('button', { name: /^Messages/ }).click();
  await activity.getByRole('button', { name: '7 days' }).click();
  await expect(activity.getByRole('table', { name: 'Messages per day, last 7 days' })).toBeAttached();
  await expect(activity.getByRole('table').getByRole('row')).toHaveCount(8);

  const calendar = page.getByRole('region', { name: 'Day by day' });
  const days = calendar.getByRole('list', { name: 'Last 30 days' }).getByRole('button');
  await expect(days).toHaveCount(30);
  await days.first().click();
  await expect(days.first()).toHaveAttribute('aria-pressed', 'true');
  // "16 November, Monday: 0 page views, 0 leads" → the panel beside it says "Monday 16 November".
  const [, date, weekday] = /^(\d+\s+\w+), (\w+):/.exec((await days.first().textContent())!)!;
  await expect(calendar.getByText(`${weekday} ${date}`, { exact: true })).toBeVisible();
});

test('a university reads about students, and its plans list only what it really gets', async ({ page }) => {
  await login(page, '+256700000005');
  await page.goto('/dashboard/institution/analytics');
  await expect(page.getByRole('heading', { name: 'Your week' })).toBeVisible();
  await expect(page.getByText('Answer every student')).toBeVisible();
  await page.goto('/dashboard/institution/plans');
  const premium = page.getByRole('region', { name: 'Premium' });
  await expect(premium.getByText('Up to 40 photos')).toBeVisible();
  await expect(page.getByText('UNEB results')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('FEATURED');
});

test('only the super admin gets the numbers page', async ({ page }) => {
  await login(page, '+256700000010');
  await page.goto('/dashboard/admin');
  await page.getByText('More numbers').click();
  await expect(page.getByRole('heading', { name: 'Overall progress' })).toBeVisible();
  await expect(page.locator('.dash-super')).toBeVisible();
  await page.getByRole('combobox', { name: 'Period' }).click();
  const asked = page.waitForResponse((r) => r.url().includes('/admin/dashboard?days=90') && r.ok());
  await page.getByRole('option', { name: 'Last 90 days' }).click();
  await asked;

  // The tabs: a click and the arrow keys both switch the chart.
  const tabs = page.getByRole('tablist', { name: 'What to show' });
  await tabs.getByRole('tab', { name: 'Leads' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Leads', exact: true })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab', { name: 'New users' })).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'New users' })).toBeVisible();
  // The search in "Waiting for you".
  await page.getByRole('searchbox', { name: 'Search what is waiting' }).fill('no such name');
  await expect(page.getByText('No match. Try another name.')).toBeVisible();

  await page.context().clearCookies();
  await login(page, '+256700000009'); // a moderator
  await page.goto('/dashboard/admin');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.dash-super')).toHaveCount(0);
});

test('a second phone number of a school is a row to call on its page', async ({ page }, info) => {
  await login(page, '+256700000010');
  test.skip(info.project.name !== 'phone', 'it changes one school');
  const slug = 'hillside-primary-school-wakiso';
  const api = process.env.E2E_API_URL ?? 'http://localhost:4000';
  const { id } = (await (await page.request.get(`${api}/schools/${slug}`)).json()) as { id: string };
  const form = `/dashboard/admin/schools/${id}/profile`;
  const save = async (numbers: string) => {
    await page.goto(form);
    await page.getByLabel('Other phone numbers').fill(numbers);
    await page.getByRole('button', { name: /^Save/ }).first().click();
    await expect(page.getByText('Saved. Changes are live.').first()).toBeVisible();
  };
  await save('0772 000 555, 0414 000 556');
  await page.goto(`/schools/${slug}`);
  const contact = page.getByRole('list', { name: 'Contact', exact: true });
  await expect(contact.locator('a[href="tel:+256772000555"]')).toBeVisible();
  await expect(contact.locator('a[href="tel:+256414000556"]')).toBeVisible();
  await contact.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('contact.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await save('');
});

test('super admin downloads the schools of the list in Excel', async ({ page }, info) => {
  await login(page, '+256700000010');
  await page.goto('/dashboard/admin/schools?q=hillside');
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'These, all details' }).click();
  expect((await file).suggestedFilename()).toMatch(/^schools-\d{4}-\d\d-\d\d\.xlsx$/);
  await page.screenshot({ path: info.outputPath('excel.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
