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
  // The tabs, and the band behind them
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

test('while the address bar is away the tabs are back at the page’s end, which comes that much sooner', async ({ page }) => {
  await writeRecipe(page, long);
  await page.waitForTimeout(700);
  const bar = 56;
  const tab = page.getByRole('tab', { name: 'Recipes' });
  // The window as Chrome has it then: taller than the page's scroll view, whose layout stays
  await page.evaluate((taller) => {
    const height = window.innerHeight + taller;
    Object.defineProperty(window, 'innerHeight', { get: () => height });
    Object.defineProperty(window.visualViewport, 'height', { get: () => height });
    delete (window as { ScrollTimeline?: unknown }).ScrollTimeline;
  }, bar);
  const scrollTo = (left: number) =>
    page.evaluate(async (rest) => {
      const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find((element) => element.checkVisibility({ visibilityProperty: true }))!;
      const to = scroller.scrollHeight - scroller.clientHeight - rest;
      const from = scroller.scrollTop;
      for (let step = 1; step <= 20; step += 1) {
        scroller.scrollTop = from + ((to - from) * step) / 20;
        await new Promise((done) => requestAnimationFrame(done));
      }
    }, left);
  // Near the end first: they wait for a flick to slow down, so only the unhurried rest takes them away
  await scrollTo(bar + 500);
  await page.waitForTimeout(700);
  await scrollTo(bar + 250);
  await expect(tab).not.toBeInViewport();
  await scrollTo(bar);
  await expect.poll(async () => Math.round((await tab.boundingBox())!.y)).toBe(page.viewportSize()!.height - 20 - 46);
});

test('the tabs go and come with the address bar, as far as it has moved', async ({ page }) => {
  await writeRecipe(page, long);
  await page.waitForTimeout(700);
  // No browser here has a bar that goes: this is what Chrome says of one, with the window as tall as without it
  await page.addStyleTag({ content: '[data-browser-bar] > div { height: 100px !important; }' });
  const seen = await page.evaluate(async () => {
    const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find((element) => element.checkVisibility({ visibilityProperty: true }))!;
    const tab = document.querySelector('[role="tab"]')!;
    const small = window.innerHeight;
    let away = 0;
    // `innerHeight` only follows once the finger lifts: until then it says how tall the window was before
    let resized = small;
    Object.defineProperty(window, 'innerHeight', { get: () => resized });
    const lift = () => {
      resized = small + away;
      window.dispatchEvent(new Event('resize'));
    };
    Object.defineProperty(window.visualViewport, 'height', { get: () => small + away });
    // The window measured anew, as after it was turned
    const width = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { get: () => width + 0.001 });
    const place = tab.getBoundingClientRect().top;
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const drag = async (by: number) => {
      const steps = Math.abs(by) / 10;
      for (let step = 0; step < steps; step += 1) {
        scroller.scrollTop += Math.sign(by) * 10;
        away = Math.min(100, Math.max(0, away + Math.sign(by) * 10));
        window.visualViewport!.dispatchEvent(new Event('resize'));
        await frame();
      }
      await frame();
      return Math.round(tab.getBoundingClientRect().top - place);
    };
    const way: number[] = [];
    // Down with the finger, resting halfway, and on
    way.push(await drag(50));
    await new Promise((done) => setTimeout(done, 600));
    way.push(await drag(0));
    way.push(await drag(50));
    lift();
    way.push(await drag(100));
    // Up again, with `innerHeight` still that of the window without the bar
    way.push(await drag(-50));
    way.push(await drag(-50));
    return way;
  });
  const [half, rested, gone, on, back, there] = seen;
  expect(gone).toBeGreaterThanOrEqual(66);
  expect(Math.abs(half - gone / 2)).toBeLessThanOrEqual(1);
  expect(rested).toBe(half);
  expect(on).toBe(gone);
  expect(Math.abs(back - gone / 2)).toBeLessThanOrEqual(1);
  expect(there).toBe(0);
});
