import { expect, test, type Page } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

// Chrome on Android hides its address bar while one scrolls only if the page's scroll view can stand in for the document
// ("implicit root scroller"). A browser on a computer has no such bar, so this checks what Chrome asks for
// (`RootScrollerController::IsValidImplicit` in Chromium)
async function hidesAddressBar(page: Page) {
  return page.evaluate(() => {
    const scrollers = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).filter((element) => element.checkVisibility({ visibilityProperty: true }));
    if (scrollers.length !== 1) return [`${scrollers.length} pages in front`];
    const [scroller] = scrollers;
    const problems: string[] = [];
    const box = scroller.getBoundingClientRect();
    if (box.x || box.y || box.width !== window.innerWidth || box.height !== window.innerHeight) problems.push(`doesn't fill the window: ${box.x} ${box.y} ${box.width} ${box.height}`);
    if (scroller.scrollHeight <= scroller.clientHeight) problems.push('nothing to scroll');
    if (getComputedStyle(scroller).opacity !== '1') problems.push('see-through');
    for (let around = scroller.parentElement; around && around !== document.documentElement; around = around.parentElement) {
      const { overflowX, overflowY, clipPath, maskImage } = getComputedStyle(around);
      if (overflowX !== 'visible' || overflowY !== 'visible' || clipPath !== 'none' || maskImage !== 'none') problems.push(`clipped by ${around.tagName} ${around.className}`);
    }
    return problems;
  });
}

const long = {
  title: 'Slow stew',
  ingredients: Array.from({ length: 14 }, (_, index) => `${index + 1} carrots, kind ${index + 1}`),
  steps: Array.from({ length: 5 }, (_, index) => `Stir the pot well and wait for a while, round ${index + 1}.`.repeat(12)),
};

test('every kind of page that scrolls lets the browser hide its address bar', async ({ page }) => {
  const errors = collectErrors(page);
  // A page over the tabs
  await page.goto('/recipe/new');
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 500 });
  expect(await hidesAddressBar(page)).toEqual([]);
  // A page in a tab, over the tab's own
  await writeRecipe(page, long);
  expect(await hidesAddressBar(page)).toEqual([]);
  // A tab's own page, with other tabs open behind it
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  await expect.poll(() => hidesAddressBar(page)).toEqual([]);
  expect(errors).toEqual([]);
});

/**
 * What is fixed over the page and not held at the window's bottom alone: Chrome moves only that along with its bar
 * (`ComputedStyle::IsFixedToBottom`), the rest would stay behind until the finger lifts. `computedStyleMap` says
 * `auto` where it is, `getComputedStyle` would say pixels.
 */
async function heldAtBothEnds(page: Page) {
  return page.evaluate(() => {
    const fixed = Array.from(document.querySelectorAll<HTMLElement>('body *')).filter(
      (element) => getComputedStyle(element).position === 'fixed' && element.checkVisibility({ visibilityProperty: true }) && !element.closest('[aria-modal]'),
    );
    const held = fixed.filter((element) => element.computedStyleMap().get('bottom')?.toString() !== 'auto');
    return { found: held.length, wrong: held.filter((element) => element.computedStyleMap().get('top')?.toString() !== 'auto').map((element) => element.outerHTML.slice(0, 200)) };
  });
}

test('what floats at the bottom of the window goes along with the address bar', async ({ page }) => {
  const check = async () => {
    const { found, wrong } = await heldAtBothEnds(page);
    expect(wrong).toEqual([]);
    return found;
  };
  await writeRecipe(page, long);
  // The tabs, and the sheet's end over them
  expect(await check()).toBeGreaterThanOrEqual(2);
  // The line one writes on the grocery list, over the tabs
  await page.goto('/groceries');
  await expect(page.getByRole('tab', { name: 'Recipes' })).toBeVisible();
  await expect.poll(check).toBeGreaterThanOrEqual(3);
  if (page.viewportSize()!.width >= 640) return;
  // The form's Save
  await page.goto('/recipe/new');
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
  await expect.poll(check).toBeGreaterThanOrEqual(1);
});

test('the document stays where it is, though nothing in it clips the page', async ({ page }) => {
  await writeRecipe(page, long);
  await page.evaluate(() => {
    const below = document.createElement('div');
    below.style.cssText = 'position: absolute; top: 3000px; height: 10px; width: 10px';
    document.body.append(below);
    below.scrollIntoView();
  });
  await expect.poll(() => page.evaluate(() => [window.scrollY, document.body.scrollTop])).toEqual([0, 0]);
  await page.mouse.move(200, 300);
  await page.mouse.wheel(0, 20000);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

/** A browser that hides its address bar only for the document: Firefox on a phone, by what the app asks it (an iPhone's are the same to it). */
async function likeFirefox(page: Page) {
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = ((name: string, value?: string) => (name === '-moz-appearance' ? true : value === undefined ? supports(name) : supports(name, value))) as typeof CSS.supports;
    const match = window.matchMedia.bind(window);
    window.matchMedia = (query) => match(query === '(pointer: coarse)' ? 'all' : query);
  });
}

const documentRoom = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

test.describe('where only the document hides the address bar', () => {
  test.beforeEach(async ({ page }) => {
    await likeFirefox(page);
  });

  test('the document scrolls every page, and each is where it was left', async ({ page }) => {
    const errors = collectErrors(page);
    await writeRecipe(page, long);
    await expect.poll(() => documentRoom(page)).toBeGreaterThan(200);
    // A finger's scroll is the document's
    await page.mouse.move(195, 400);
    await page.mouse.wheel(0, 260);
    await expect.poll(() => scrolled(page)).toBe(260);
    // The tabs stay at the window's bottom, and the page's name has come into the line at its top
    const tab = page.getByRole('tab', { name: 'Settings' });
    expect(Math.round((await tab.boundingBox())!.y)).toBe(page.viewportSize()!.height - 20 - 46);

    await tab.click();
    await expect(page.getByText('Units', { exact: true })).toBeVisible();
    await expect.poll(() => scrolled(page)).toBe(0);
    await expect.poll(() => documentRoom(page)).toBeGreaterThan(200);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => scrolled(page)).toBe(400);
    // Its title has shrunk into the bar, which stays at the window's top
    const title = page.getByRole('heading', { name: 'Settings' });
    await expect.poll(async () => (await title.boundingBox())!.y).toBeLessThan(40);
    expect((await title.boundingBox())!.y).toBeGreaterThanOrEqual(0);

    await page.getByRole('tab', { name: 'Recipes' }).click();
    // And stays there: a browser puts the document somewhere itself a moment after going back
    await page.waitForTimeout(400);
    expect(await scrolled(page)).toBe(260);
    await tab.click();
    await page.waitForTimeout(400);
    expect(await scrolled(page)).toBe(400);
    expect(errors).toEqual([]);
  });

  test('while something is written the page is in its own scroll view, where it was, and then the document scrolls again', async ({ page }) => {
    // Low enough for the form to scroll at every width
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 500 });
    await page.goto('/recipe/new');
    const title = page.getByRole('textbox', { name: 'Title' });
    await expect(title).toBeVisible();
    // It opens ready to write
    await title.blur();
    await expect.poll(() => documentRoom(page)).toBeGreaterThan(100);
    await page.evaluate(() => window.scrollTo(0, 60));
    await expect.poll(() => scrolled(page)).toBe(60);
    const before = (await title.boundingBox())!.y;
    await title.focus();
    await expect.poll(() => documentRoom(page)).toBe(0);
    expect(Math.abs((await title.boundingBox())!.y - before)).toBeLessThanOrEqual(1);
    await title.blur();
    await expect.poll(() => scrolled(page)).toBe(60);
    expect(Math.abs((await title.boundingBox())!.y - before)).toBeLessThanOrEqual(1);
  });

  test('what the app scrolls to is reached, while something is written and while the document scrolls', async ({ page }) => {
    await page.goto('/groceries');
    const line = page.getByPlaceholder('What do you need?');
    await line.click();
    for (let index = 1; index <= 30; index += 1) {
      await page.keyboard.type(`Thing ${index}`);
      await page.keyboard.press('Enter');
    }
    const last = page.getByRole('checkbox', { name: 'Thing 30' });
    await expect(last).toBeInViewport();
    // The document scrolls to the list's end; the line is pressed there, and the page goes up to what is added
    await line.blur();
    await expect.poll(() => documentRoom(page)).toBeGreaterThan(200);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(last).not.toBeInViewport();
    await line.click();
    await page.keyboard.type('Wine');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('checkbox', { name: 'Wine' })).toBeInViewport();
    // The same by the scroll view itself, as the document scrolls for it
    await line.blur();
    await expect.poll(() => documentRoom(page)).toBeGreaterThan(200);
    await page.evaluate(() => (document.querySelector('[data-page-scroll][data-scrolls-document]') as unknown as { scrollTo: (to: { y: number; animated: boolean }) => void }).scrollTo({ y: 150, animated: false }));
    await expect.poll(() => scrolled(page)).toBe(150);
  });
});
