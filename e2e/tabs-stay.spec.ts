import { expect, test } from '@playwright/test';

import { writeRecipe } from './helpers';

const long = {
  title: 'Slow stew',
  ingredients: Array.from({ length: 14 }, (_, index) => `${index + 1} carrots, kind ${index + 1}`),
  steps: Array.from({ length: 5 }, (_, index) => `Stir the pot well and wait for a while, round ${index + 1}. `.repeat(12).trim()),
};

test('in a browser the tabs stay in their place while a page scrolls', async ({ page }) => {
  await writeRecipe(page, long);
  const tab = page.getByRole('tab', { name: 'Recipes' });
  await expect(tab).toBeInViewport();
  // A page that has just changed its size isn't scrolled by the person for a moment
  await page.waitForTimeout(700);
  const places = await page.evaluate(async () => {
    const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find((element) => element.checkVisibility({ visibilityProperty: true }))!;
    const top = () => Math.round(document.querySelector('[role="tab"]')!.getBoundingClientRect().top);
    const seen = new Set([top()]);
    for (const by of [10, -10]) {
      for (let step = 0; step < 40; step += 1) {
        scroller.scrollTop += by;
        await new Promise((done) => requestAnimationFrame(done));
        seen.add(top());
      }
      await new Promise((done) => setTimeout(done, 500));
      seen.add(top());
    }
    return Array.from(seen);
  });
  expect(places).toEqual([page.viewportSize()!.height - 20 - 46]);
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
