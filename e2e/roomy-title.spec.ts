import { expect, test } from '@playwright/test';

import { collectErrors } from './helpers';

// A tab's own page has its large title over the card with its content; scrolling the list shrinks the title into the
// page's own bar, where it stays
test('the title stands over the card and shrinks into the bar as the list scrolls', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/settings');

  const title = page.getByRole('heading', { name: 'Settings' });
  // Wait for the page itself, not just its title: the room is laid out with the list
  await expect(page.getByText('Account', { exact: true })).toBeVisible();
  const rest = await title.boundingBox();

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

  // Back at the top, it is large again
  await page.mouse.wheel(0, -2000);
  await expect(async () => expect((await title.boundingBox())!.height).toBeCloseTo(rest!.height, 0)).toPass();
  expect(errors).toEqual([]);
});

test('on a phone, tapping the search folds the title, and the keyboard holds the fold until it goes', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'The docked search is for a phone');
  const errors = collectErrors(page);
  await page.goto('/cookbooks');
  const title = page.getByRole('heading', { name: 'Cookbooks' });
  const search = page.getByRole('searchbox', { name: 'Search cookbooks' });
  await expect(search).toBeVisible();
  await expect(page.getByText('No cookbooks yet')).toBeVisible();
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
  await expect(async () => expect((await title.boundingBox())!.height).toBeCloseTo(rest!.height, 0)).toPass();
  expect(errors).toEqual([]);
});

// A page whose content fits doesn't scroll, and its title stays large; from 640px the add button is on the title's line
test('a short tab page does not scroll, and from 640px its add button is on the title line', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await page.goto('/cookbooks');
  const title = page.getByRole('heading', { name: 'Cookbooks' });
  await expect(page.getByText('No cookbooks yet')).toBeVisible();
  const rest = await title.boundingBox();
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(400);
  expect(await title.boundingBox()).toEqual(rest);
  if (testInfo.project.name === 'computer') {
    const add = await page.getByRole('button', { name: 'Add cookbook' }).boundingBox();
    // On the title's line: their middles at the same height (the title's box has a little room for descenders)
    expect(Math.abs(add!.y + add!.height / 2 - (rest!.y + rest!.height / 2))).toBeLessThanOrEqual(5);
  }
  expect(errors).toEqual([]);
});
