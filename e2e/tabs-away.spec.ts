import { expect, test, type Page } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

/** Scrolls the page in front by `by`, in small steps like a finger. */
async function scrollBy(page: Page, by: number) {
  await page.evaluate(async (distance) => {
    const scroller = Array.from(document.querySelectorAll<HTMLElement>('[data-page-scroll]')).find(
      (element) => element.checkVisibility({ visibilityProperty: true }) && element.scrollHeight > element.clientHeight,
    );
    if (!scroller) throw new Error('No page to scroll');
    for (let step = 0; step < 10; step += 1) {
      scroller.scrollTop += distance / 10;
      await new Promise((done) => requestAnimationFrame(done));
    }
  }, by);
  // The tabs' way out or back
  await page.waitForTimeout(650);
}

/** How many of the fades over the page's end (`DockBand`) show in the window. */
function fadesInView(page: Page) {
  return page.evaluate(
    () =>
      Array.from(document.querySelectorAll('[id^="dockBand"]')).filter((gradient) => {
        const svg = gradient.closest('svg')!;
        const box = svg.getBoundingClientRect();
        return svg.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && box.top < window.innerHeight && box.bottom > 0;
      }).length,
  );
}

const long = {
  title: 'Slow stew',
  ingredients: Array.from({ length: 14 }, (_, index) => `${index + 1} carrots, kind ${index + 1}`),
  steps: Array.from({ length: 5 }, (_, index) => `Stir the pot well and wait for a while, round ${index + 1}.`),
};

// Stepping away while a page scrolls is switched off for now (`hideOnScroll` in `AppTabBar`); how it moves is still tested below
test('the tabs stay where they are as the page scrolls', async ({ page }) => {
  const errors = collectErrors(page);
  await writeRecipe(page, long);
  const tab = page.getByRole('tab', { name: /^Groceries|^Grocery/ });
  await expect(tab).toBeInViewport();
  // A page that has just changed its size isn't scrolled by the person for a moment
  await page.waitForTimeout(700);
  const place = (await tab.boundingBox())!.y;
  const fades = await fadesInView(page);

  // Down, a little up, down to the page's end
  for (const by of [200, -30, 100, 9000]) {
    await scrollBy(page, by);
    await expect(tab).toBeInViewport();
    expect((await tab.boundingBox())!.y).toBe(place);
    expect(await fadesInView(page)).toBe(fades);
  }
  expect(errors).toEqual([]);
});

test('on a phone the tabs and the search move as one piece', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The tabs stay on a computer');
  await page.goto('/groceries');
  await expect(page.getByPlaceholder('What do you need?')).toBeVisible();
  // The room between the two at points of the way, both ways: the transitions are held there, so a slow computer
  // measures the same
  const rooms = await page.evaluate(() => {
    const root = document.documentElement;
    const tab = document.querySelector('[role="tab"]')!;
    const line = document.querySelector('[placeholder="What do you need?"]')!;
    const measured: { room: number; moved: number }[] = [];
    const start = tab.getBoundingClientRect().top;
    const measure = () => {
      const top = tab.getBoundingClientRect().top;
      measured.push({ room: Math.round(top - line.getBoundingClientRect().bottom), moved: Math.round(top - start) });
    };
    measure();
    root.removeAttribute('data-tabs-still');
    for (const away of [true, false]) {
      root.toggleAttribute('data-tabs-away', away);
      const moves = document.getAnimations().filter((move) => (move.effect as KeyframeEffect).target?.matches('[data-tabs-move]'));
      for (const at of [100, 200, 300]) {
        moves.forEach((move) => {
          move.pause();
          move.currentTime = at;
        });
        measure();
      }
      moves.forEach((move) => move.finish());
    }
    return measured;
  });
  // It was on its way at each of them, not there already
  expect(rooms.slice(1).every(({ moved }) => moved > 0 && moved < 66)).toBe(true);
  expect(new Set(rooms.map(({ room }) => room)).size).toBe(1);
});

test('on a phone the tabs slide out of the window and back without fading', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The tabs stay on a computer');
  await writeRecipe(page, long);
  await expect(page.getByRole('tab', { name: 'Recipes' })).toBeInViewport();
  const seen = await page.evaluate(() => {
    const root = document.documentElement;
    const tab = document.querySelector('[role="tab"]')!;
    const measured: { opacity: number; top: number }[] = [];
    const measure = () => {
      let opacity = 1;
      for (let at: Element | null = tab; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
      measured.push({ opacity, top: tab.getBoundingClientRect().top });
    };
    root.removeAttribute('data-tabs-still');
    for (const away of [true, false]) {
      root.toggleAttribute('data-tabs-away', away);
      const moves = document.getAnimations().filter((move) => (move.effect as KeyframeEffect).target?.matches('[data-tabs-move]'));
      for (const at of [100, 200, 300]) {
        moves.forEach((move) => {
          move.pause();
          move.currentTime = at;
        });
        measure();
      }
      moves.forEach((move) => move.finish());
      measure();
    }
    return measured;
  });
  expect(seen.every(({ opacity }) => opacity === 1)).toBe(true);
  // Away they are below the window's edge, and then back in their place
  expect(seen[3].top).toBeGreaterThanOrEqual(844);
  expect(seen[7].top).toBe(844 - 20 - 46);
});

test('on a phone the line to write in and the tabs stay where they are as the list scrolls', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'The tabs stay on a computer');
  const errors = collectErrors(page);
  await page.goto('/groceries');
  const line = page.getByPlaceholder('What do you need?');
  await line.click();
  for (let index = 1; index <= 24; index += 1) {
    await page.keyboard.type(`thing ${index}`);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Escape');
  // The list glides to its top for each line added
  await page.waitForTimeout(1000);
  const before = (await line.boundingBox())!;
  // The line's backdrop is solid along its outline: no fade over the list
  expect(await fadesInView(page)).toBe(0);
  const tab = page.getByRole('tab', { name: 'Recipes' });

  await scrollBy(page, 200);
  await expect(tab).toBeInViewport();
  await expect(line).toBeInViewport();
  expect((await line.boundingBox())!.y).toBeCloseTo(before.y, 0);

  await line.click();
  await page.keyboard.type('one more');
  await page.keyboard.press('Enter');
  await expect(page.getByText('one more')).toBeVisible();
  await expect(tab).toBeInViewport();
  expect(errors).toEqual([]);
});
