import { expect, test, type Page } from '@playwright/test';

import { writeRecipe } from './helpers';

type Frame = { title: number | null; search: boolean; add: boolean };

/**
 * Keeps, from the page's first moment on, what each frame drew: where the empty state's title is (null while it can't
 * be seen), and whether the docked search and the add button across the row are there.
 */
async function watchFrames(page: Page, empty: string, search: string, add: string) {
  await page.addInitScript(
    (names) => {
      const frames: Frame[] = [];
      (window as unknown as { frames: Frame[] }).frames = frames;
      const seen = (element: Element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
      const read = () => {
        const title = Array.from(document.querySelectorAll('[dir="auto"], h1, h2, h3')).find((element) => element.textContent === names.empty && seen(element));
        const search = Array.from(document.querySelectorAll('[placeholder]')).some((element) => element.getAttribute('placeholder') === names.search && seen(element));
        // On a phone the search's plus has the same name: only a button that says it counts
        const add = Array.from(document.querySelectorAll('[role="button"], button')).some((element) => element.textContent === names.add && seen(element));
        const frame = { title: title ? Math.round(title.getBoundingClientRect().top) : null, search, add };
        const last = frames[frames.length - 1];
        if (!last || JSON.stringify(last) !== JSON.stringify(frame)) frames.push(frame);
      };
      // What was just painted: read right after the frame, before anything else can change the page
      const watch = () => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = read;
        port2.postMessage(null);
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    },
    { empty, search, add },
  );
}

const framesOf = (page: Page) => page.evaluate(() => (window as unknown as { frames: Frame[] }).frames);

for (const tab of [
  { path: '/', empty: 'No recipes yet', search: 'Search recipes', add: 'Add recipe' },
  { path: '/cookbooks', empty: 'No cookbooks yet', search: 'Search cookbooks', add: 'Add cookbook' },
]) {
  test(`${tab.path} opens empty with everything in its place from the first frame`, async ({ page }) => {
    await watchFrames(page, tab.empty, tab.search, tab.add);
    await page.goto(tab.path);
    await expect(page.getByText(tab.empty)).toBeVisible();
    await expect(page.getByRole('button', { name: tab.add })).toBeVisible();
    await page.waitForTimeout(500);
    const frames = await framesOf(page);
    expect(frames.some((frame) => frame.search)).toBe(false);
    expect(new Set(frames.flatMap((frame) => frame.title ?? [])).size).toBe(1);
    // The add button comes with it, not after it
    expect(frames.some((frame) => frame.title !== null && !frame.add)).toBe(false);
  });
}

test('with recipes, a phone never shows the add button of the empty page first', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 640, 'From 640px the add button is always on the title’s line');
  await writeRecipe(page);
  await watchFrames(page, 'No recipes yet', 'Search recipes', 'Add recipe');
  await page.goto('/');
  await expect(page.getByPlaceholder('Search recipes')).toBeVisible();
  await page.waitForTimeout(500);
  const frames = await framesOf(page);
  expect(frames.some((frame) => frame.add || frame.title !== null)).toBe(false);
});

for (const tab of [
  { name: 'Recipes', empty: 'No recipes yet', search: 'Search recipes', add: 'Add recipe' },
  { name: 'Cookbooks', empty: 'No cookbooks yet', search: 'Search cookbooks', add: 'Add cookbook' },
]) {
  test(`${tab.name}, first chosen from another tab, has its empty state in its place at once`, async ({ page }) => {
    await watchFrames(page, tab.empty, tab.search, tab.add);
    await page.goto('/groceries');
    await expect(page.getByPlaceholder('What do you need?')).toBeVisible();
    await page.getByRole('tab', { name: tab.name }).click();
    await expect(page.getByText(tab.empty)).toBeVisible();
    await page.waitForTimeout(500);
    const frames = await framesOf(page);
    expect(frames.some((frame) => frame.search)).toBe(false);
    expect(new Set(frames.flatMap((frame) => frame.title ?? [])).size).toBe(1);
    // The add button comes with it, not after it
    expect(frames.some((frame) => frame.title !== null && !frame.add)).toBe(false);
  });
}
