import { expect, test } from '@playwright/test';
import { login } from './auth';

/** Dashboard → Website: what the super admin saves shows on the public pages at once (owner, 2026-12-19). */
test('the super admin changes the contacts and the home title', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'One shared setting: run once');
  const api = process.env.E2E_API_URL ?? 'http://localhost:4000';
  await login(page, '+256700000010');
  const before: unknown = await (await page.request.get(`${api}/admin/site-content`)).json();
  try {
    await page.goto('/dashboard/admin/website');
    await page.getByLabel('Title, green words').fill('perfect school');
    await page.getByLabel('Phone', { exact: true }).fill('0772 123456');
    await page.getByLabel('WhatsApp', { exact: true }).fill('0782 123456');
    await page.getByLabel('Facebook link').fill('not a link');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Paste the full Facebook link')).toBeVisible();
    await page.getByLabel('Facebook link').fill('https://facebook.com/schoolsportal');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Saved. The website is updated.')).toBeVisible();

    await expect(async () => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toContainText('perfect school', {
        timeout: 1000,
      });
    }).toPass();
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: '0772 123456' })).toHaveAttribute(
      'href',
      'tel:+256772123456',
    );
    await expect(footer.getByRole('link', { name: /on Facebook/ })).toBeVisible();

    // Sign-up, a school without a mobile number: call us or WhatsApp us (owner, 2026-12-30).
    const { results } = (await (await page.request.get(`${api}/search?category=schools`)).json()) as {
      results: { name: string }[];
    };
    const visitor = await browser.newPage();
    await visitor.route('**/auth/claim/numbers', (r) => r.fulfill({ json: { sms: true, numbers: [] } }));
    for (const width of [1280, 360]) {
      await visitor.setViewportSize({ width, height: 800 });
      await visitor.goto('/register?type=SCHOOL_ADMIN');
      await visitor.getByRole('button', { name: /^Yes/ }).click();
      await visitor.getByRole('searchbox').fill(results[0]!.name);
      await visitor.getByRole('button', { name: results[0]!.name }).first().click();
      const talk = visitor.getByRole('region', { name: 'Talk to us' });
      await expect(talk).toContainText('WhatsApp or call us.');
      await expect(visitor.getByLabel('Your phone number')).toHaveCount(0);
      await expect(talk.getByRole('link', { name: /^Call us/ })).toHaveAttribute('href', 'tel:+256772123456');
      await expect(talk.getByRole('link', { name: /^WhatsApp us/ })).toHaveAttribute(
        'href',
        /^https:\/\/wa\.me\/256782123456\?text=Hello/,
      );
      await visitor.waitForTimeout(700);
      await visitor.screenshot({ path: info.outputPath(`talk-${width}.png`) });
      const over = await visitor.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(over).toBeLessThanOrEqual(0);
    }
    await visitor.close();
  } finally {
    const r = await page.request.put(`${api}/admin/site-content`, { data: before });
    expect(r.ok()).toBe(true);
  }
});
