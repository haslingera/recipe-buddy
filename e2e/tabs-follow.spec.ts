import { expect, test, type Page } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

const long = {
  title: 'Slow stew',
  ingredients: Array.from({ length: 14 }, (_, index) => `${index + 1} carrots, kind ${index + 1}`),
  steps: Array.from({ length: 5 }, (_, index) => `Stir the pot well and wait for a while, round ${index + 1}. `.repeat(12).trim()),
};

/** How far down the tabs are from their place, and how far the page is scrolled. */
const look = (page: Page) =>
  page.evaluate(() => {
    const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find((element) => element.checkVisibility({ visibilityProperty: true }))!;
    const bar = document.querySelector('[role="tab"]')!.getBoundingClientRect();
    return { down: Math.round(bar.top - (window.innerHeight - 20 - 46)), at: Math.round(scroller.scrollTop), end: scroller.scrollHeight - scroller.clientHeight };
  });

/** Scrolls the page there in small steps, as a finger does, without resting. */
async function scrollTo(page: Page, to: number) {
  await page.evaluate(async (target) => {
    const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find((element) => element.checkVisibility({ visibilityProperty: true }))!;
    while (Math.abs(scroller.scrollTop - target) > 1) {
      scroller.scrollTop += Math.max(-12, Math.min(12, target - scroller.scrollTop));
      await new Promise((done) => requestAnimationFrame(done));
    }
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, to);
}

const settled = async (page: Page, down: number) => {
  await page.waitForTimeout(600);
  expect((await look(page)).down).toBe(down);
};
/** Out of the window: the 86px what floats goes, and 34 more */
const out = 120;

async function openLong(page: Page) {
  await writeRecipe(page, long);
  await expect(page.getByRole('tab', { name: 'Recipes' })).toBeInViewport();
  // A page that has just changed its size isn't scrolled by the person for a moment
  await page.waitForTimeout(700);
}

test('the tabs go along with the page after 48px, and settle where they are left', async ({ page }) => {
  const errors = collectErrors(page);
  await openLong(page);
  // The title first: not before 120px
  await scrollTo(page, 118);
  expect((await look(page)).down).toBe(0);
  // Left less than halfway, or near the top, they come back in
  await scrollTo(page, 160);
  expect((await look(page)).down).toBe(40);
  await settled(page, 0);
  // They wait 48px from where the page rested, then go 1px for each px, and stay out
  await scrollTo(page, 200);
  expect((await look(page)).down).toBe(0);
  await scrollTo(page, 238);
  expect((await look(page)).down).toBe(30);
  await scrollTo(page, 500);
  await settled(page, out);
  // Back after 48px up, and with the page from there
  await scrollTo(page, 455);
  expect((await look(page)).down).toBe(out);
  await scrollTo(page, 392);
  expect((await look(page)).down).toBe(26);
  await settled(page, 0);
  // At the page's end they stay away, and come back after 48px up from there
  const { end } = await look(page);
  await scrollTo(page, end - 200);
  expect((await look(page)).down).toBe(out);
  await scrollTo(page, end - 30);
  expect((await look(page)).down).toBe(out);
  await scrollTo(page, end);
  await settled(page, out);
  await scrollTo(page, end - 40);
  await settled(page, out);
  await scrollTo(page, end - 150);
  await settled(page, 0);
  expect(errors).toEqual([]);
});

test('small ups and downs leave the tabs where they are', async ({ page }) => {
  await openLong(page);
  // Left there they come in, and wait 48px from there
  await scrollTo(page, 160);
  await settled(page, 0);
  for (const to of [200, 165, 205, 162, 200]) {
    await scrollTo(page, to);
    expect((await look(page)).down).toBe(0);
  }
  await scrollTo(page, 500);
  for (const to of [460, 500, 465, 490]) {
    await scrollTo(page, to);
    expect((await look(page)).down).toBe(out);
  }
});

test('a finger holds the tabs halfway, and they settle once it lets go', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'needs a touch screen');
  await openLong(page);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 12, y }] });
  const drag = async (from: number, to: number) => {
    await touch('touchStart', from);
    for (let y = from; y !== to; ) {
      y += Math.max(-10, Math.min(10, to - y));
      await touch('touchMove', y);
      await page.waitForTimeout(16);
    }
  };
  // On its way, at rest under the finger for longer than a page needs to settle
  await drag(650, 480);
  await page.waitForTimeout(100);
  const { down } = await look(page);
  expect(down).toBeGreaterThan(5);
  expect(down).toBeLessThan(60);
  await page.waitForTimeout(700);
  expect((await look(page)).down).toBe(down);
  await touch('touchEnd');
  await settled(page, 0);
});

test('the tabs are in on another tab, and for the keyboard’s focus', async ({ page }) => {
  await openLong(page);
  await scrollTo(page, 500);
  await settled(page, out);
  await page.getByRole('tab', { name: 'Cookbooks' }).focus();
  await settled(page, 0);
  await scrollTo(page, 620);
  await settled(page, out);
  await page.getByRole('tab', { name: 'Cookbooks' }).evaluate((element: HTMLElement) => element.click());
  await expect(page.getByRole('tab', { name: 'Cookbooks' })).toHaveAttribute('aria-selected', 'true');
  await expect.poll(async () => page.evaluate(() => Math.round(document.querySelector('[role="tab"]')!.getBoundingClientRect().bottom - window.innerHeight))).toBe(-20);
});

test('a browser without scroll timelines moves the tabs just the same', async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as { ScrollTimeline?: unknown }).ScrollTimeline;
  });
  await openLong(page);
  await scrollTo(page, 160);
  expect((await look(page)).down).toBe(40);
  await settled(page, 0);
  await scrollTo(page, 500);
  await settled(page, out);
  await scrollTo(page, 392);
  await settled(page, 0);
});

test('the sheet ends above the tabs, and the line is as far from its end as from its sides', async ({ page }) => {
  await page.goto('/groceries');
  const line = page.getByPlaceholder('What do you need?');
  await expect(line).toBeVisible();
  const { width, height } = page.viewportSize()!;
  // The tabs with 20px of the frame above and below them
  const end = height - 20 - 46 - 20;
  const paper = page.locator('[data-field-frame]').filter({ has: line });
  await expect.poll(async () => { const box = (await paper.boundingBox())!; return Math.round(end - box.y - box.height); }).toBe(20);
  if (width < 640) expect(Math.round((await paper.boundingBox())!.x)).toBe(20);
  // The frame is over the page from there on, and takes what is pressed on it
  const over = (y: number) =>
    page.evaluate((at) => {
      const element = document.elementFromPoint(4, at)!;
      return { frame: getComputedStyle(element).backgroundColor === 'rgb(226, 229, 224)', inPage: Boolean(element.closest('[data-page-scroll]')) };
    }, y);
  expect(await over(end + 2)).toEqual({ frame: true, inPage: false });
  expect((await over(end - 40)).inPage).toBe(true);
});
