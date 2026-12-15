import { expect, test } from '@playwright/test';

import { collectErrors } from './helpers';

// On a phone a tab's own page has its title standing on the list under a tall room; scrolling the list takes the room
// away and folds the title into the page's own bar, where it stays
test('on a phone, the title stands on the list and folds into the bar as the list scrolls', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'The roomy title is for a phone; from 640px the title is in the content');
  const errors = collectErrors(page);
  await page.goto('/settings');

  const title = page.getByRole('heading', { name: 'Settings' });
  // Wait for the page itself, not just its title: the room is laid out with the list
  await expect(page.getByText('Account', { exact: true })).toBeVisible();
  await expect(async () => expect((await title.boundingBox())!.y).toBeGreaterThan(150)).toPass();
  // At rest the title is well down the screen, over the list
  const rest = await title.boundingBox();
  expect(rest!.y).toBeGreaterThan(150);

  // Scrolled well past the room, the title has folded into the bar at the top and stayed there
  await page.mouse.move(195, 600);
  await page.mouse.wheel(0, 800);
  await expect(async () => {
    const folded = await title.boundingBox();
    expect(folded!.y).toBeLessThan(30);
    expect(folded!.height).toBeLessThan(rest!.height);
  }).toPass();
  await expect(page.getByText('Account', { exact: true })).not.toBeInViewport();
  await expect(title).toBeInViewport();

  // Back at the top, it stands on the list again
  await page.mouse.wheel(0, -2000);
  await expect(async () => {
    const back = await title.boundingBox();
    expect(back!.y).toBeGreaterThan(150);
  }).toPass();
  expect(errors).toEqual([]);
});

test('on a phone, tapping the search folds the title, and the keyboard holds the fold until it goes', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'The docked search is for a phone');
  const errors = collectErrors(page);
  await page.goto('/cookbooks');
  const title = page.getByRole('heading', { name: 'Cookbooks' });
  const search = page.getByRole('searchbox', { name: 'Search cookbooks' });
  await expect(search).toBeVisible();
  await expect(async () => expect((await title.boundingBox())!.y).toBeGreaterThan(150)).toPass();
  const rest = await title.boundingBox();
  const isFolded = async () => {
    const box = await title.boundingBox();
    expect(box!.y).toBeLessThan(30);
    expect(box!.height).toBeLessThan(rest!.height);
  };

  // Tapping the line folds the title into the bar, so the list sits between the bar and the keyboard
  await search.click();
  await expect(isFolded).toPass();

  // A keyboard on the screen (the window shrinks, as a phone's browser does): the list can't be pulled back past the fold
  await page.setViewportSize({ width: 390, height: 520 });
  await page.waitForTimeout(500);
  await page.mouse.move(195, 300);
  await page.mouse.wheel(0, -1000);
  await page.waitForTimeout(500);
  await isFolded();

  // The keyboard goes: nothing moves, and then the page scrolls back to rest
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await isFolded();
  await page.mouse.wheel(0, -1000);
  await expect(async () => expect((await title.boundingBox())!.y).toBeGreaterThan(150)).toPass();
  expect(errors).toEqual([]);
});
