import { expect, test } from '@playwright/test';
import { login } from './auth';

/** Each person deletes their own notices (owner, 2026-12-29). The list is made here, so no demo notices are lost. */
test('a school deletes one notification, then all of them', async ({ page }) => {
  await login(page, '+256700000003');
  let items = ['Premium plan for Lakeview', 'New enquiry', 'Plan expiring soon'].map((title, i) => ({
    id: `n${i}`,
    title,
    body: 'UGX 100,000, ref EDU-1',
    link: null,
    readAt: null,
    createdAt: '2026-12-29T08:00:00.000Z',
  }));
  await page.route(/:4000\/notifications/, async (route) => {
    const id = /notifications\/(n\d)$/.exec(route.request().url())?.[1];
    if (route.request().method() === 'DELETE') items = id ? items.filter((n) => n.id !== id) : [];
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET,POST,DELETE',
      'access-control-allow-headers': 'content-type',
    };
    await route.fulfill({ json: { items, unread: items.length }, headers });
  });
  await page.goto('/dashboard/notifications');
  // The school keeps its own menu here.
  await expect(
    page.locator('a[href="/dashboard/school/enquiries"]').filter({ visible: true }).first(),
  ).toBeVisible();
  const list = page.getByRole('list', { name: 'Notifications' });
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await list.getByRole('button', { name: 'Delete: New enquiry' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /Notifications\s*2/ })).toBeVisible();

  // All at once is asked first.
  await page.getByRole('button', { name: 'Delete all' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Delete all' }).click();
  await page.getByRole('button', { name: 'Yes, delete all' }).click();
  await expect(page.getByText('No notifications yet.')).toBeVisible();
});
