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
