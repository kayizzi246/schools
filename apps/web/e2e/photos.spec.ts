import { expect, test, type Page } from '@playwright/test';
import { login } from './auth';

/** Photos page: real uploads to storage, resized copies, cover and delete. Leaves the demo school as it was. */
const tile = (page: Page, n: number) =>
  page.getByRole('button', { name: new RegExp(`edit photo ${n}:`, 'i') });
const tiles = (page: Page) => page.getByRole('button', { name: /edit photo \d+:/i });

async function remove(page: Page, n: number) {
  await tile(page, n).click();
  const popup = page.getByRole('dialog').filter({ hasText: /Photo \d+ of/ });
  await popup.getByRole('button', { name: 'Delete photo' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(popup).toBeHidden();
}

test('school owner uploads photos, makes one the cover, and deletes them', async ({ page }) => {
  await login(page, '+256700000003');
  await page.goto('/dashboard/school/photos');
  await expect(tile(page, 1)).toBeVisible();
  const before = await tiles(page).count();

  // A file that is not a picture is refused with a clear message.
  await page.getByLabel('Choose photos').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not a picture'),
  });
  await expect(page.getByText('notes.txt: use JPG, PNG or WebP')).toBeVisible();
  await expect(tiles(page)).toHaveCount(before);

  // Two pictures at once.
  await page
    .getByLabel('Choose photos')
    .setInputFiles(['public/icons/icon-512.png', 'public/icons/maskable-512.png']);
  await expect(page.getByText('2 photos added.', { exact: false })).toBeVisible();
  await expect(tiles(page)).toHaveCount(before + 2);

  // They are saved, and the browser can really show them.
  await page.reload();
  await expect(tiles(page)).toHaveCount(before + 2);
  const img = tile(page, before + 1).locator('img');
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const src = (await img.getAttribute('src'))!;

  // Deleting the cover gives the cover back to the first photo.
  await tile(page, before + 1).click();
  await page.getByRole('button', { name: 'Make this the cover' }).click();
  await expect(page.getByText('Cover photo: parents see it first')).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  const added = page.locator('li', { has: page.locator(`img`) }).filter({ hasText: 'Cover' });
  await expect(added).toHaveCount(1);
  await page.reload();
  await expect(tiles(page)).toHaveCount(before + 2);
  const at = (await tiles(page).allInnerTexts()).findIndex((t) => /cover/i.test(t)) + 1;
  await remove(page, at);
  await expect(tiles(page)).toHaveCount(before + 1);
  await remove(page, before + 1);
  await expect(tiles(page)).toHaveCount(before);
  await page.reload();
  await expect(tiles(page)).toHaveCount(before);
  await expect(tile(page, 1)).toContainText('Cover');

  // The file itself is gone from storage too.
  expect((await page.request.get(src)).ok()).toBe(false);
});
