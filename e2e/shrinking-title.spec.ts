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

test('the title first goes up to where the room above and under it is equal, then shrinks with that room equal', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/settings');
  const title = page.getByRole('heading', { name: 'Settings', level: 1 });
  await expect(page.getByRole('tab', { name: /^Settings/ })).toBeVisible();
  await expect.poll(async () => (await title.boundingBox())?.height ?? 0).toBeGreaterThan(34);
  // On a computer the title is lower at rest, with more room under it (`titlePlace`)
  const [lift, under, bar] = info.project.name === 'phone' ? [32, 16, 60] : [36, 24, 76];
  // The title's line without the room under it for its descenders (`LargeTitle oneLine`)
  const line = async () => {
    const box = (await title.boundingBox())!;
    const height = (box.height * 40) / 48;
    return { top: box.y, middle: box.y + height / 2, height };
  };
  const rest = await line();
  expect(rest.top).toBeCloseTo(lift + under, 0);

  // Halfway up and all the way: as large as it was
  await scrollPage(page, lift / 2);
  expect((await line()).top).toBeCloseTo(lift / 2 + under, 0);
  await scrollPage(page, lift);
  const up = await line();
  expect(up.height).toBeCloseTo(rest.height, 0);
  expect(up.top).toBeCloseTo(under, 0);

  // Halfway through shrinking the band has closed by 6 of its 12px, and the title is in its middle; then in the bar's
  await scrollPage(page, lift + 18);
  const half = await line();
  expect(half.height).toBeLessThan(rest.height - 5);
  expect(half.middle).toBeCloseTo((bar + 6) / 2, 0);
  await scrollPage(page, lift + 36);
  expect((await line()).middle).toBeCloseTo(bar / 2, 0);
  expect(errors).toEqual([]);
});

for (const [path, name, empty] of [
  ['/', 'My recipes', 'No recipes yet'],
  ['/cookbooks', 'Cookbooks', 'No cookbooks yet'],
  ['/groceries', 'Grocery list', 'Nothing on the list'],
]) {
  test(`${name}, empty, does not scroll, and its title stays large`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(path);
    await expect(page.getByText(empty)).toBeVisible();
    const title = page.getByRole('heading', { name, level: 1 });
    // Once the page has its room (the docked line's height)
    await page.waitForTimeout(500);
    const before = (await title.boundingBox())!;
    const words = (await page.getByText(empty).boundingBox())!;
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(300);
    expect(await title.boundingBox()).toEqual(before);
    expect(await page.getByText(empty).boundingBox()).toEqual(words);
    expect(errors).toEqual([]);
  });
}

test('the grocery list’s ⋯ stays right beside the title as it shrinks, also when it came after the title', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/groceries');
  // Empty: there is no ⋯ yet
  await page.getByPlaceholder('What do you need?').click();
  for (let index = 1; index <= 24; index += 1) {
    await page.keyboard.type(`thing ${index}`);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Escape');
  // The list glides to its top for each line added
  await page.waitForTimeout(1000);
  const title = page.getByRole('heading', { name: 'Grocery list', level: 1 });
  const menu = page.getByRole('button', { name: 'More actions' }).first();
  const gap = async () => {
    const box = (await title.boundingBox())!;
    return Math.round((await menu.boundingBox())!.x - box.x - box.width);
  };
  const rest = await gap();
  await scrollPage(page, 300);
  expect(Math.abs((await gap()) - rest)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
