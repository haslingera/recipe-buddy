import { expect, test } from '@playwright/test';

// Without the app's code: what a person sees while it is still loading
test.describe('while the app loads', () => {
  test.use({ javaScriptEnabled: false });

  test('a tab opens as its empty page, the sheet and the tabs in their places', async ({ page }) => {
    await page.goto('/groceries');
    await expect(page.locator('.opening-tab')).toHaveCount(5);
    await expect(page.locator('.opening-sheet')).toBeVisible();
  });

  test('any other page opens as the plain frame, without tabs it may not have', async ({ page }) => {
    await page.goto('/recipe/new');
    await expect(page.locator('.opening')).toBeVisible();
    await expect(page.locator('.opening-tab')).toHaveCount(0);
  });
});

test('the app takes over without moving the tabs', async ({ page }) => {
  // The app's code comes only once the empty page has been measured
  let load = () => {};
  const measured = new Promise<void>((resolve) => (load = resolve));
  await page.route(/entry.*(\.js|\.bundle)/, async (route) => {
    await measured;
    await route.continue();
  });
  await page.goto('/settings', { waitUntil: 'commit' });
  const middle = async (locator: ReturnType<typeof page.locator>) => {
    const box = (await locator.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  await expect(page.locator('.opening-tab')).toHaveCount(5);
  const marks = await Promise.all([0, 1, 2, 3, 4].map((index) => middle(page.locator('.opening-tab').nth(index))));
  load();
  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveCount(5);
  await expect(page.locator('.opening')).toHaveCount(0);
  for (const [index, mark] of marks.entries()) {
    await expect.poll(async () => Math.abs((await middle(tabs.nth(index))).y - mark.y)).toBeLessThan(1.5);
    expect(Math.abs((await middle(tabs.nth(index))).x - mark.x)).toBeLessThan(1.5);
  }
});
