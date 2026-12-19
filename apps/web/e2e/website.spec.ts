import { expect, test } from '@playwright/test';
import { login } from './auth';

/** Dashboard → Website: what the super admin saves shows on the public pages at once (owner, 2026-12-19). */
test('the super admin changes the contacts and the home title', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'One shared setting: run once');
  const api = process.env.E2E_API_URL ?? 'http://localhost:4000';
  await login(page, '+256700000010');
  const before: unknown = await (await page.request.get(`${api}/admin/site-content`)).json();
  try {
    await page.goto('/dashboard/admin/website');
    await page.getByLabel('Title, green words').fill('perfect school');
    await page.getByLabel('Phone', { exact: true }).fill('0772 123456');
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
  } finally {
    const r = await page.request.put(`${api}/admin/site-content`, { data: before });
    expect(r.ok()).toBe(true);
  }
});
