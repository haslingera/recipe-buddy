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

test('on a phone, searching takes the room above the title away, so the matches have room over the keyboard', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'The docked search is for a phone');
  const errors = collectErrors(page);
  await page.goto('/cookbooks');
  const title = page.getByRole('heading', { name: 'Cookbooks' });
  await expect(page.getByRole('searchbox', { name: 'Search cookbooks' })).toBeVisible();
  await expect(async () => expect((await title.boundingBox())!.y).toBeGreaterThan(150)).toPass();
  const rest = await title.boundingBox();

  await page.getByRole('searchbox', { name: 'Search cookbooks' }).click();
  // The title glides up but stays large
  await expect(async () => {
    const up = await title.boundingBox();
    expect(up!.y).toBeLessThan(rest!.y - 100);
    expect(up!.height).toBeCloseTo(rest!.height, 0);
  }).toPass();
  expect(errors).toEqual([]);
});
