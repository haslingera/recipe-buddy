import { expect, test, type Page } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

// A phone's browser hides its address bar while the document scrolls, and Chrome on Android also while a scroll view
// that fills the window does, if nothing around it clips it (`RootScrollerController::IsValidImplicit` in Chromium). The
// bar is to stay (the owner). A browser on a computer has no such bar, so this checks that neither is the case
async function barStays(page: Page) {
  return page.evaluate(() => {
    const scrollers = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).filter((element) => element.checkVisibility({ visibilityProperty: true }));
    if (scrollers.length !== 1) return `${scrollers.length} pages in front`;
    const [scroller] = scrollers;
    if (scroller.scrollHeight <= scroller.clientHeight) return 'nothing to scroll';
    scroller.scrollTop = 60;
    if (!scroller.scrollTop) return "the page's scroll view doesn't scroll";
    window.scrollTo(0, 60);
    if (window.scrollY) return 'the document scrolls';
    for (let around = scroller.parentElement; around && around !== document.documentElement; around = around.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(around);
      if (overflowX !== 'visible' && overflowY !== 'visible') return 'stays';
    }
    return 'nothing clips the page';
  });
}

const long = {
  title: 'Slow stew',
  ingredients: Array.from({ length: 14 }, (_, index) => `${index + 1} carrots, kind ${index + 1}`),
  steps: Array.from({ length: 5 }, (_, index) => `Stir the pot well and wait for a while, round ${index + 1}.`.repeat(12)),
};

test('no kind of page lets the browser hide its address bar as it scrolls', async ({ page }) => {
  const errors = collectErrors(page);
  // A page over the tabs
  await page.goto('/recipe/new');
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 500 });
  await expect.poll(() => barStays(page)).toBe('stays');
  // A page in a tab, over the tab's own
  await writeRecipe(page, long);
  await expect.poll(() => barStays(page)).toBe('stays');
  // A tab's own page, with other tabs open behind it
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  await expect.poll(() => barStays(page)).toBe('stays');
  expect(errors).toEqual([]);
});

test('scrolling past the end of a page never moves the document', async ({ page }) => {
  await writeRecipe(page, long);
  await page.mouse.move(200, 300);
  await page.mouse.wheel(0, 20000);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => [window.scrollY, document.body.scrollTop])).toEqual([0, 0]);
});
