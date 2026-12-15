import { expect, test, type Page } from '@playwright/test';

import { collectErrors } from './helpers';

/** The element the page scrolls in (the document itself doesn't scroll on the web). */
async function scrollPage(page: Page, y: number) {
  await page.evaluate((to) => {
    const scrollers = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]'));
    const shown = scrollers.find((element) => element.offsetParent !== null && element.scrollHeight > element.clientHeight);
    if (shown) shown.scrollTop = to;
  }, y);
  // The browser draws the title along the scroll in its next frames
  await page.waitForTimeout(300);
}

test('a tab page has its title large at its top, and it shrinks into the bar as the page scrolls', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/settings');
  const title = page.getByRole('heading', { name: 'Settings', level: 1 });
  // The page itself, not the bundler's loading screen
  await expect(page.getByRole('tab', { name: /^Settings/ })).toBeVisible();
  await expect(title).toBeVisible();
  // Large once the page has settled in
  await expect.poll(async () => (await title.boundingBox())?.height ?? 0).toBeGreaterThan(34);
  const rest = (await title.boundingBox())!;
  // With room above it
  expect(rest.y).toBeGreaterThanOrEqual(20);

  await scrollPage(page, 400);
  const shrunk = (await title.boundingBox())!;
  // The bar title's size (20 of 34), still on the content's edge, higher up
  expect(shrunk.height / rest.height).toBeCloseTo(20 / 34, 1);
  expect(Math.abs(shrunk.x - rest.x)).toBeLessThan(2);
  expect(shrunk.y).toBeLessThan(rest.y);

  await scrollPage(page, 0);
  expect((await title.boundingBox())!.height).toBeCloseTo(rest.height, 0);
  expect(errors).toEqual([]);
});

test('a tab page that fits does not scroll, and its title stays large', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/cookbooks');
  await expect(page.getByText('No cookbooks yet')).toBeVisible();
  const title = page.getByRole('heading', { name: 'Cookbooks', level: 1 });
  const before = (await title.boundingBox())!;
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  expect(await title.boundingBox()).toEqual(before);
  expect(errors).toEqual([]);
});
