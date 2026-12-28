import { expect, test, type Page } from '@playwright/test';

// The production build has a service worker, which would answer before the fake replies below.
test.use({ serviceWorkers: 'block' });

/**
 * The payment pop-up says which mobile money network the account's number belongs to. The API's answers are stubbed, so
 * this needs no login or data, and no order is made.
 */
const API = process.env.E2E_API_URL ?? 'http://localhost:4000';

async function openPlans(page: Page, phone: string) {
  const origin = new URL(test.info().project.use.baseURL!).origin;
  const answers: Record<string, unknown> = {
    '/me': {
      id: 'u1',
      name: 'Test Parent',
      phone,
      email: null,
      role: 'LEARNER',
      isPhoneVerified: true,
      districtId: null,
      memberships: [],
      providerProfile: null,
    },
    '/auth/providers': { pass: true, sms: false },
    '/access/me': { unlocked: false, active: null, accessUntil: null, payments: [] },
    '/access/plans': [
      { code: 'DAY', name: 'Day pass', days: 1, priceUGX: 2000 },
      { code: 'WEEK', name: 'Week pass', days: 7, priceUGX: 5000 },
      { code: 'MONTH', name: 'Month pass', days: 30, priceUGX: 10000 },
    ],
    '/access/buy': { redirectUrl: `${origin}/offline-checkout`, merchantRef: 'TEST-1' },
    '/payments/status': { status: 'PENDING' },
  };
  await page.route(`${API}/**`, (route) => {
    const body = answers[new URL(route.request().url()).pathname];
    return route.fulfill({
      status: body ? 200 : 404,
      json: body ?? {},
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type',
      },
    });
  });
  await page.route('**/offline-checkout', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>Pesapal page</p>' }),
  );
  await page.context().addCookies([{ name: 'sp_in', value: '1', url: origin }]);
  await page.goto('/refunds');
  const myPass = page.getByRole('button', { name: 'My pass' }).filter({ visible: true }).first();
  const menu = page.getByRole('button', { name: /menu/i }).filter({ visible: true }).first();
  // On a wide screen the button comes once the account is loaded; the menu button is there before it.
  if (test.info().project.name === 'desktop') await expect(myPass).toBeVisible({ timeout: 15_000 });
  await expect(myPass.or(menu).first()).toBeVisible();
  if (!(await myPass.isVisible())) await menu.click();
  await myPass.click();
  await page.getByRole('button', { name: 'Get a pass' }).click();
  await expect(page.getByRole('dialog', { name: 'Choose a pass' })).toBeVisible();
  return page.getByRole('dialog');
}

for (const [phone, text, choose] of [
  ['+256772123456', 'MTN number', 'choose MTN MoMo'],
  ['+256752123456', 'Airtel number', 'choose Airtel Money'],
] as const) {
  test(`${text}: the hint shows before and next to the Pesapal page`, async ({ page }) => {
    const dialog = await openPlans(page, phone);
    await expect(dialog.getByText(`${text}: ${choose} next`)).toBeVisible();
    await expect(dialog.getByRole('radio', { name: /week pass/i })).toBeChecked();
    await page.screenshot({ path: test.info().outputPath('plans.png') });
    await dialog.getByRole('button', { name: /^pay/i }).click();
    await expect(dialog.getByText(`${text}: ${choose} below`)).toBeVisible();
    await expect(
      page.frameLocator('iframe[title="Pesapal payment"]').getByText('Pesapal page'),
    ).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('pay.png') });
  });
}

test('a number of another network gets no hint', async ({ page }) => {
  const dialog = await openPlans(page, '+256712123456');
  await expect(dialog.getByRole('button', { name: /^pay/i })).toBeEnabled();
  await expect(dialog.getByText(/(MTN|Airtel) number:/)).toHaveCount(0);
  await expect(dialog.getByText('Next: choose MoMo, Airtel Money or card')).toBeVisible();
});

test.describe('on an iPhone', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
  test('the screen does not zoom into Pesapal’s fields, only while its page is open', async ({ page }) => {
    const dialog = await openPlans(page, '+256772123456');
    const viewport = page.locator('meta[name="viewport"]');
    await expect(viewport).not.toHaveAttribute('content', /maximum-scale/);
    await dialog.getByRole('button', { name: /^pay/i }).click();
    await expect(viewport).toHaveAttribute('content', /width=device-width.*maximum-scale=1/);
    await dialog.getByRole('button', { name: 'Back' }).click();
    await expect(viewport).not.toHaveAttribute('content', /maximum-scale/);
  });
});
